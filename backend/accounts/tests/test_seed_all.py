from decimal import Decimal
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Employee
from customers.models import Customer
from finance.models import Charge, Fine, Payment
from finance.services import FinanceQuery


class SeedAllCommandTests(TestCase):
    def _seed(self):
        call_command('seed_all', stdout=StringIO())

    def test_creates_logins_linked_to_employees(self):
        self._seed()

        for username, role in (('marina', 'MANAGER'), ('paulo', 'ATTENDANT'), ('rita', 'ATTENDANT')):
            user = User.objects.get(username=username)
            self.assertTrue(user.check_password('giro2026'))
            self.assertEqual(Employee.objects.get(user_id=user.pk).role, role)

    def test_seeded_manager_can_log_in_and_read_profile(self):
        self._seed()
        client = APIClient()
        access = client.post(
            '/api/auth/login/',
            {'username': 'marina', 'password': 'giro2026'},
            format='json',
        ).data['access']
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        self.assertEqual(client.get('/api/auth/me/').data['role'], 'MANAGER')

    def test_seeded_customer_can_log_in_and_read_profile(self):
        self._seed()
        customer = Customer.objects.get(national_id='11111111111')
        client = APIClient()
        response = client.post(
            '/api/auth/login/',
            {'username': 'ana@example.test', 'password': 'giro2026'},
            format='json',
        )
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {response.data["access"]}')

        profile = client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data['role'], 'CUSTOMER')
        self.assertEqual(profile.data['customer_id'], customer.pk)
        self.assertEqual(customer.user.username, 'ana@example.test')

    def test_admin_without_employee_is_denied(self):
        self._seed()
        client = APIClient()
        client.force_authenticate(User.objects.get(username='admin'))

        self.assertEqual(client.get('/api/auth/me/').status_code, 403)

    def test_finance_demo_shows_rules_4_and_12(self):
        self._seed()
        ana = Customer.objects.get(national_id='11111111111')
        bruno = Customer.objects.get(national_id='22222222222')

        self.assertFalse(FinanceQuery().customer_has_pending(ana.pk))
        self.assertTrue(FinanceQuery().customer_has_pending(bruno.pk))
        damage = Fine.objects.get(customer_id=bruno.pk, fine_type='DAMAGE')
        self.assertEqual(damage.amount, Decimal('150.00'))
        self.assertEqual(
            Charge.objects.get(customer_id=bruno.pk, charge_type='DAMAGE_REPAIR').amount,
            Decimal('300.00'),
        )

    def test_is_idempotent(self):
        self._seed()
        counts = (User.objects.count(), Payment.objects.count(), Fine.objects.count())

        self._seed()

        self.assertEqual(
            (User.objects.count(), Payment.objects.count(), Fine.objects.count()),
            counts,
        )
