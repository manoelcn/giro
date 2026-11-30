"""Liga o RentalService real do módulo rentals aos services reais de finance.

Garante que os contratos (ports.py do rentals) são atendidos pela implementação de verdade,
não só pelos fakes.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from django.test import TestCase

from finance.domain.exceptions import DelinquentCustomerException
from finance.models import Charge, Deposit, Fine
from finance.services import FinanceQuery, FineService, PaymentService
from rentals.domain.enums import RentalStatus
from rentals.domain.exceptions import InsufficientDepositException, PendingBalanceException
from rentals.services.ports import Inspection, Quote, RentalTerms
from rentals.services.rental_service import RentalService
from rentals.services.reservation_service import ReservationService
from rentals.tests.fakes import (
    FakeCustomerService,
    FakeInspectionService,
    FakeInsuranceService,
    FakeQuoteService,
    FakeVehicleService,
)


class RentalsWithRealFinanceTests(TestCase):
    def setUp(self):
        self.starts_at = datetime(2030, 1, 1, 10, tzinfo=UTC)
        self.expected_return_at = self.starts_at + timedelta(days=3)
        self.vehicle_service = FakeVehicleService()
        self.vehicle_service.terms[12] = RentalTerms(
            daily_rate=Decimal('120.00'),
            minimum_deposit=Decimal('300.00'),
            operational=True,
        )
        quote_service = FakeQuoteService()
        quote_service.result = Quote(
            daily_rate=Decimal('120.00'),
            first_day_amount=Decimal('145.00'),
            quoted_total=Decimal('435.00'),
        )
        self.inspections = FakeInspectionService()
        self.payments = PaymentService()
        self.fines = FineService()
        self.query = FinanceQuery()
        self.reservation_service = ReservationService(
            vehicle_service=self.vehicle_service,
            quote_service=quote_service,
            payment_service=self.payments,
        )
        self.rental_service = RentalService(
            vehicle_service=self.vehicle_service,
            inspection_service=self.inspections,
            customer_service=FakeCustomerService(),
            payment_service=self.payments,
            fine_service=self.fines,
            finance_query=self.query,
            insurance_service=FakeInsuranceService(),
        )

    def _create_rental(self):
        inputs = {
            'customer_id': 41,
            'vehicle_id': 12,
            'starts_at': self.starts_at,
            'expected_return_at': self.expected_return_at,
            'pickup_branch_id': 3,
            'return_branch_id': 3,
            'insurance_id': None,
        }
        _, rental = self.reservation_service.create(**inputs, accepted_total=Decimal('435.00'))
        self.inspections.inspections[(rental.pk, 'EXIT')] = Inspection(901, 'EXIT')
        self.inspections.inspections[(rental.pk, 'ENTRY')] = Inspection(902, 'ENTRY')
        return rental

    def test_full_cycle_uses_real_deposit_and_releases_remainder(self):
        rental = self._create_rental()
        self.payments.register_deposit(rental.pk, Decimal('500.00'), 'CARD')

        self.rental_service.pick_up(rental.pk, inspection_id=901, now=self.starts_at)
        result = self.rental_service.return_vehicle(
            rental.pk,
            inspection_id=902,
            return_branch_id=3,
            now=self.expected_return_at,
        )
        finalized = self.rental_service.finalize(rental.pk)

        self.assertEqual(result.balance_due, Decimal('435.00'))
        self.assertEqual(finalized.status, RentalStatus.COMPLETED)
        deposit = Deposit.objects.get(rental_id=rental.pk)
        self.assertEqual(deposit.amount_applied, Decimal('435.00'))
        self.assertEqual(deposit.amount_released, Decimal('65.00'))
        self.assertEqual(deposit.branch_id, 3)
        self.assertFalse(self.query.customer_has_pending(41))

    def test_return_applies_damage_to_real_deposit_without_creating_a_fine(self):
        rental = self._create_rental()
        self.payments.register_deposit(rental.pk, Decimal('600.00'), 'CARD')
        self.inspections.inspections[(rental.pk, 'ENTRY')] = Inspection(
            inspection_id=902,
            inspection_type='ENTRY',
            has_damage=True,
            damages=Decimal('150.00'),
        )
        self.rental_service.pick_up(rental.pk, inspection_id=901, now=self.starts_at)

        result = self.rental_service.return_vehicle(
            rental.pk,
            inspection_id=902,
            return_branch_id=3,
            now=self.expected_return_at,
        )

        self.assertEqual(result.damage_charge_amount, Decimal('150.00'))
        self.assertEqual(result.balance_due, Decimal('435.00'))
        self.assertFalse(Fine.objects.filter(rental_id=rental.pk).exists())
        damage_charge = Charge.objects.get(
            rental_id=rental.pk,
            charge_type='DAMAGE_REPAIR',
        )
        self.assertEqual(damage_charge.status, Charge.Status.PAID)

    def test_pickup_is_blocked_without_real_deposit(self):
        rental = self._create_rental()
        self.payments.register_deposit(rental.pk, Decimal('299.99'), 'PIX')

        with self.assertRaises(InsufficientDepositException):
            self.rental_service.pick_up(rental.pk, inspection_id=901, now=self.starts_at)

    def test_late_return_leaves_customer_delinquent_until_paid(self):
        rental = self._create_rental()
        self.payments.register_deposit(rental.pk, Decimal('300.00'), 'CARD')
        self.rental_service.pick_up(rental.pk, inspection_id=901, now=self.starts_at)

        result = self.rental_service.return_vehicle(
            rental.pk,
            inspection_id=902,
            return_branch_id=3,
            now=self.expected_return_at + timedelta(days=1, hours=2),
        )

        self.assertEqual(result.late_day_count, 2)
        self.assertEqual(Fine.objects.get(rental_id=rental.pk).amount, Decimal('264.00'))
        with self.assertRaises(PendingBalanceException) as context:
            self.rental_service.finalize(rental.pk)
        self.assertEqual(context.exception.fields['balance_due'], '399.00')
        with self.assertRaises(DelinquentCustomerException):
            self.query.ensure_customer_can_rent(41)

        self.payments.settle(rental.pk, Decimal('399.00'), 'PIX')
        finalized = self.rental_service.finalize(rental.pk)

        self.assertEqual(finalized.status, RentalStatus.COMPLETED)
        self.query.ensure_customer_can_rent(41)

    def test_cancellation_fee_becomes_pending_charge(self):
        rental = self._create_rental()

        result = self.reservation_service.cancel(
            rental.reservation_id,
            now=self.starts_at - timedelta(hours=2),
        )

        self.assertEqual(result.cancellation_charge.amount, Decimal('29.00'))
        self.assertEqual(self.query.balance_due(rental.pk), Decimal('29.00'))
        self.assertTrue(self.query.customer_has_pending(41))
