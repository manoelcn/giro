from decimal import Decimal

from django.test import TestCase

from finance.domain.exceptions import (
    DelinquentCustomerException,
    InvalidPaymentMethodException,
    NothingToSettleException,
    OverpaymentException,
)
from finance.models import Charge, Deposit, Fine, Payment
from finance.services import FinanceQuery, FineService, PaymentService
from finance.tests.fakes import FakeRentalDirectory


class FinanceContractsTests(TestCase):
    """Contratos consumidos pelo módulo rentals (assinaturas não podem mudar)."""

    def setUp(self):
        self.rentals = FakeRentalDirectory()
        self.rentals.add(12, customer_id=41, branch_id=1)
        self.payments = PaymentService(rentals=self.rentals)
        self.fines = FineService(rentals=self.rentals)
        self.query = FinanceQuery(rentals=self.rentals)

    def test_register_deposit_and_is_deposit_paid(self):
        deposit = self.payments.register_deposit(12, Decimal('300.00'), Payment.Method.CARD)

        self.assertTrue(deposit.is_deposit)
        self.assertEqual(deposit.status, Payment.Status.SETTLED)
        self.assertEqual(deposit.customer_id, 41)
        self.assertEqual(deposit.branch_id, 1)
        self.assertTrue(self.payments.is_deposit_paid(12, Decimal('300.00')))
        self.assertFalse(self.payments.is_deposit_paid(12, Decimal('300.01')))

    def test_is_deposit_paid_is_false_without_deposit(self):
        self.assertFalse(self.payments.is_deposit_paid(99, Decimal('1.00')))

    def test_deposits_accumulate(self):
        self.payments.register_deposit(12, Decimal('100.00'), 'PIX')
        self.payments.register_deposit(12, Decimal('200.00'), 'CASH')

        self.assertTrue(self.payments.is_deposit_paid(12, Decimal('300.00')))

    def test_deposit_method_cannot_be_used_by_customer(self):
        with self.assertRaises(InvalidPaymentMethodException):
            self.payments.register_deposit(12, Decimal('300.00'), 'DEPOSIT')

    def test_create_pending_charge_and_balance_due(self):
        charge_id = self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('435.00'))
        self.fines.create(12, 41, 'LATE', Decimal('132.00'))

        self.assertEqual(Charge.objects.get(pk=charge_id).branch_id, 1)
        self.assertEqual(self.query.balance_due(12), Decimal('567.00'))

    def test_settle_pays_open_debts_and_records_payment(self):
        self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('100.00'))
        self.fines.create(12, 41, 'LATE', Decimal('50.00'))

        payment = self.payments.settle(12, Decimal('120.00'), Payment.Method.PIX)

        self.assertEqual(payment.amount, Decimal('120.00'))
        self.assertFalse(payment.is_deposit)
        self.assertEqual(Charge.objects.get().status, Charge.Status.PAID)
        fine = Fine.objects.get()
        self.assertEqual(fine.status, Fine.Status.PENDING)
        self.assertEqual(fine.amount_paid, Decimal('20.00'))
        self.assertEqual(self.query.balance_due(12), Decimal('30.00'))

    def test_settle_rejects_overpayment_and_empty_balance(self):
        with self.assertRaises(NothingToSettleException):
            self.payments.settle(12, Decimal('10.00'), 'PIX')

        self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('100.00'))
        with self.assertRaises(OverpaymentException):
            self.payments.settle(12, Decimal('100.01'), 'PIX')

    def test_fine_create_contract(self):
        fine = self.fines.create(12, 41, Fine.FineType.LATE, Decimal('79.99'))

        self.assertEqual(fine.status, Fine.Status.PENDING)
        self.assertEqual(fine.branch_id, 1)

    def test_customer_has_pending_reflects_open_debts(self):
        self.assertFalse(self.query.customer_has_pending(41))

        self.fines.create(12, 41, 'LATE', Decimal('79.99'))
        self.assertTrue(self.query.customer_has_pending(41))
        with self.assertRaises(DelinquentCustomerException):
            self.query.ensure_customer_can_rent(41)

        self.payments.settle(12, Decimal('79.99'), 'CASH')
        self.assertFalse(self.query.customer_has_pending(41))
        self.query.ensure_customer_can_rent(41)

    def test_pending_charge_also_blocks_customer(self):
        self.payments.create_pending_charge(12, 41, 'CANCELLATION', Decimal('29.00'))

        self.assertTrue(self.query.customer_has_pending(41))

    def test_close_deposit_covers_balance_and_releases_remainder(self):
        self.payments.register_deposit(12, Decimal('300.00'), 'CARD')
        self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('120.00'))

        balance = self.payments.close_deposit(12, self.query.balance_due(12))

        self.assertEqual(balance, Decimal('0.00'))
        deposit = Deposit.objects.get(rental_id=12)
        self.assertEqual(deposit.amount_applied, Decimal('120.00'))
        self.assertEqual(deposit.amount_released, Decimal('180.00'))
        self.assertEqual(
            Payment.objects.get(method=Payment.Method.DEPOSIT).amount,
            Decimal('120.00'),
        )

    def test_close_deposit_leaves_remaining_balance(self):
        self.payments.register_deposit(12, Decimal('20.00'), 'CARD')
        self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('50.00'))

        balance = self.payments.close_deposit(12, Decimal('50.00'))

        self.assertEqual(balance, Decimal('30.00'))
        self.assertEqual(Deposit.objects.get(rental_id=12).amount_released, Decimal('0.00'))
        self.assertTrue(self.query.customer_has_pending(41))


class DamageRuleTests(TestCase):
    """Regra 12: avaria abatida da caução, excedente vira multa."""

    def setUp(self):
        self.rentals = FakeRentalDirectory()
        self.rentals.add(12, customer_id=41, branch_id=1)
        self.payments = PaymentService(rentals=self.rentals)
        self.fines = FineService(rentals=self.rentals)
        self.query = FinanceQuery(rentals=self.rentals)
        self.payments.register_deposit(12, Decimal('300.00'), 'CARD')

    def test_damage_within_deposit_creates_no_fine(self):
        result = self.fines.register_damage(12, 41, Decimal('200.00'))

        self.assertEqual(result.from_deposit, Decimal('200.00'))
        self.assertIsNone(result.fine)
        self.assertFalse(Fine.objects.exists())
        self.assertEqual(Charge.objects.get().status, Charge.Status.PAID)
        self.assertEqual(Deposit.objects.get().amount_applied, Decimal('200.00'))
        self.assertFalse(self.query.customer_has_pending(41))

    def test_damage_above_deposit_turns_excess_into_fine(self):
        result = self.fines.register_damage(12, 41, Decimal('450.00'))

        self.assertEqual(result.from_deposit, Decimal('300.00'))
        self.assertEqual(result.fine.amount, Decimal('150.00'))
        self.assertEqual(result.fine.fine_type, Fine.FineType.DAMAGE)
        self.assertEqual(self.query.balance_due(12), Decimal('150.00'))
        self.assertTrue(self.query.customer_has_pending(41))

    def test_consumed_deposit_is_not_applied_twice(self):
        self.fines.register_damage(12, 41, Decimal('250.00'))
        self.payments.create_pending_charge(12, 41, 'RENTAL_BASE', Decimal('100.00'))

        balance = self.payments.close_deposit(12, self.query.balance_due(12))

        self.assertEqual(balance, Decimal('50.00'))

    def test_pay_fine_records_payment(self):
        result = self.fines.register_damage(12, 41, Decimal('450.00'))

        payment = self.fines.pay(result.fine.pk, 'PIX')

        self.assertEqual(payment.amount, Decimal('150.00'))
        self.assertEqual(Fine.objects.get().status, Fine.Status.PAID)
        self.assertFalse(self.query.customer_has_pending(41))
