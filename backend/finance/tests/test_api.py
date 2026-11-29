from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Employee
from finance.models import Fine, Payment
from finance.services import FineService, PaymentService
from rentals.models import Rental, Reservation


def make_rental(*, customer_id: int, branch_id: int) -> Rental:
    starts_at = timezone.now() + timedelta(days=1)
    reservation = Reservation.objects.create(
        customer_id=customer_id,
        vehicle_id=1,
        pickup_branch_id=branch_id,
        return_branch_id=branch_id,
        starts_at=starts_at,
        expected_return_at=starts_at + timedelta(days=2),
        daily_rate_snapshot=Decimal('120.00'),
        quoted_total=Decimal('240.00'),
        first_day_amount_snapshot=Decimal('120.00'),
    )
    return Rental.objects.create(
        reservation=reservation,
        deposit_required_snapshot=Decimal('300.00'),
    )


def make_employee(username: str, role: str, branch_id: int) -> User:
    user = User.objects.create_user(username=username, password='senha-forte-123')
    Employee.objects.create(
        user_id=user.pk,
        full_name=username.title(),
        email=f'{username}@example.test',
        role=role,
        branch_id=branch_id,
    )
    return user


@override_settings(GIRO_AUTH_BYPASS=False)
class FinanceApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.manager = make_employee('marina', Employee.Role.MANAGER, 1)
        self.attendant = make_employee('paulo', Employee.Role.ATTENDANT, 1)
        self.own_rental = make_rental(customer_id=41, branch_id=1)
        self.other_rental = make_rental(customer_id=42, branch_id=2)
        PaymentService().create_pending_charge(
            self.own_rental.pk, 41, 'RENTAL_BASE', Decimal('240.00')
        )
        PaymentService().create_pending_charge(
            self.other_rental.pk, 42, 'RENTAL_BASE', Decimal('240.00')
        )
        self.own_fine = FineService().create(self.own_rental.pk, 41, 'LATE', Decimal('132.00'))
        self.other_fine = FineService().create(self.other_rental.pk, 42, 'LATE', Decimal('132.00'))

    def test_anonymous_is_rejected(self):
        self.assertEqual(self.client.get('/api/finance/payments').status_code, 401)

    def test_user_without_employee_is_forbidden(self):
        self.client.force_authenticate(User.objects.create_user(username='outsider'))

        self.assertEqual(self.client.get('/api/finance/payments').status_code, 403)

    def test_register_payment_settles_balance(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            '/api/finance/payments',
            {'rental_id': self.own_rental.pk, 'amount': '240.00', 'method': 'PIX'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['amount'], '240.00')
        self.assertEqual(response.data['branch_id'], 1)
        statement = self.client.get(f'/api/finance/rentals/{self.own_rental.pk}/statement').data
        self.assertEqual(statement['balance_due'], '132.00')

    def test_register_deposit(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            '/api/finance/payments',
            {
                'rental_id': self.own_rental.pk,
                'amount': '300.00',
                'method': 'CARD',
                'is_deposit': True,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data['is_deposit'])
        self.assertTrue(PaymentService().is_deposit_paid(self.own_rental.pk, Decimal('300.00')))

    def test_overpayment_returns_business_error(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            '/api/finance/payments',
            {'rental_id': self.own_rental.pk, 'amount': '9999.00', 'method': 'PIX'},
            format='json',
        )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.data['code'], 'OVERPAYMENT')
        self.assertEqual(response.data['fields']['balance_due'], '372.00')

    def test_attendant_cannot_register_payment_in_other_branch(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            '/api/finance/payments',
            {'rental_id': self.other_rental.pk, 'amount': '10.00', 'method': 'PIX'},
            format='json',
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['code'], 'ACCESS_DENIED')

    def test_manager_can_register_payment_in_any_branch(self):
        self.client.force_authenticate(self.manager)

        response = self.client.post(
            '/api/finance/payments',
            {'rental_id': self.other_rental.pk, 'amount': '10.00', 'method': 'PIX'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)

    def test_attendant_lists_only_own_branch(self):
        PaymentService().settle(self.own_rental.pk, Decimal('10.00'), 'PIX')
        PaymentService().settle(self.other_rental.pk, Decimal('10.00'), 'PIX')
        self.client.force_authenticate(self.attendant)

        payments = self.client.get('/api/finance/payments').data
        fines = self.client.get('/api/finance/fines').data

        self.assertEqual(payments['count'], 1)
        self.assertEqual(payments['results'][0]['branch_id'], 1)
        self.assertEqual([f['id'] for f in fines['results']], [self.own_fine.pk])
        self.assertEqual(
            self.client.get('/api/finance/fines', {'branch_id': 2}).status_code,
            403,
        )

    def test_manager_lists_every_branch_and_filters(self):
        self.client.force_authenticate(self.manager)

        all_fines = self.client.get('/api/finance/fines').data
        branch_two = self.client.get('/api/finance/fines', {'branch_id': 2}).data

        self.assertEqual(all_fines['count'], 2)
        self.assertEqual([f['id'] for f in branch_two['results']], [self.other_fine.pk])

    def test_fines_filter_by_status(self):
        FineService().pay(self.own_fine.pk, 'CASH')
        self.client.force_authenticate(self.manager)

        pending = self.client.get('/api/finance/fines', {'status': 'PENDING'}).data

        self.assertEqual([f['id'] for f in pending['results']], [self.other_fine.pk])

    def test_pay_fine(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            f'/api/finance/fines/{self.own_fine.pk}/pay',
            {'method': 'CASH'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['amount'], '132.00')
        self.assertEqual(Fine.objects.get(pk=self.own_fine.pk).status, Fine.Status.PAID)

    def test_pay_fine_twice_is_conflict(self):
        self.client.force_authenticate(self.attendant)
        url = f'/api/finance/fines/{self.own_fine.pk}/pay'
        self.client.post(url, {'method': 'CASH'}, format='json')

        response = self.client.post(url, {'method': 'CASH'}, format='json')

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'ALREADY_PAID')

    def test_attendant_cannot_pay_fine_of_other_branch(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.post(
            f'/api/finance/fines/{self.other_fine.pk}/pay',
            {'method': 'CASH'},
            format='json',
        )

        self.assertEqual(response.status_code, 403)

    def test_pay_unknown_fine_is_not_found(self):
        self.client.force_authenticate(self.manager)

        response = self.client.post('/api/finance/fines/9999/pay', {'method': 'PIX'}, format='json')

        self.assertEqual(response.status_code, 404)

    def test_billing_report_by_branch_and_period(self):
        PaymentService().register_deposit(self.own_rental.pk, Decimal('300.00'), 'CARD')
        PaymentService().settle(self.own_rental.pk, Decimal('240.00'), 'PIX')
        FineService().pay(self.own_fine.pk, 'CASH')
        PaymentService().settle(self.other_rental.pk, Decimal('100.00'), 'PIX')
        self.client.force_authenticate(self.manager)
        today = timezone.localdate().isoformat()

        response = self.client.get(
            '/api/finance/reports/billing',
            {'branch_id': 1, 'start': today, 'end': today},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['revenue_total'], '372.00')
        self.assertEqual(response.data['revenue_by_method']['PIX'], '240.00')
        self.assertEqual(response.data['revenue_by_method']['CASH'], '132.00')
        self.assertEqual(response.data['deposits_held_total'], '300.00')
        self.assertEqual(response.data['payment_count'], 2)

    def test_billing_report_all_branches(self):
        PaymentService().settle(self.own_rental.pk, Decimal('240.00'), 'PIX')
        PaymentService().settle(self.other_rental.pk, Decimal('100.00'), 'PIX')
        self.client.force_authenticate(self.manager)
        today = timezone.localdate().isoformat()

        response = self.client.get('/api/finance/reports/billing', {'start': today, 'end': today})

        self.assertEqual(response.data['revenue_total'], '340.00')

    def test_billing_report_is_manager_only(self):
        self.client.force_authenticate(self.attendant)
        today = timezone.localdate().isoformat()

        response = self.client.get('/api/finance/reports/billing', {'start': today, 'end': today})

        self.assertEqual(response.status_code, 403)

    def test_billing_report_rejects_inverted_period(self):
        self.client.force_authenticate(self.manager)

        response = self.client.get(
            '/api/finance/reports/billing',
            {'start': '2026-11-30', 'end': '2026-11-01'},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['code'], 'INVALID_PERIOD')

    def test_statement_lists_open_debts(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.get(f'/api/finance/rentals/{self.own_rental.pk}/statement')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['balance_due'], '372.00')
        self.assertEqual([d['kind'] for d in response.data['debts']], ['CHARGE', 'FINE'])

    def test_statement_of_other_branch_is_forbidden_for_attendant(self):
        self.client.force_authenticate(self.attendant)

        response = self.client.get(f'/api/finance/rentals/{self.other_rental.pk}/statement')

        self.assertEqual(response.status_code, 403)


@override_settings(GIRO_AUTH_BYPASS=True)
class FinanceApiBypassTests(TestCase):
    def test_bypass_lets_any_authenticated_user_see_billing(self):
        client = APIClient()
        client.force_authenticate(User.objects.create_user(username='dev'))
        today = timezone.localdate().isoformat()

        response = client.get('/api/finance/reports/billing', {'start': today, 'end': today})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Payment.objects.count(), 0)
