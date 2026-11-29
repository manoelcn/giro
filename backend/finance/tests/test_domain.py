from datetime import datetime, timezone
from decimal import Decimal

from django.test import SimpleTestCase

from finance.domain.billing import BillingCalculator, ReceivedPayment
from finance.domain.debt import Charge, Debt, Fine
from finance.domain.deposit import Deposit
from finance.domain.enums import DebtStatus
from finance.domain.exceptions import (
    DebtAlreadyPaidException,
    DelinquentCustomerException,
    InvalidAmountException,
    InvalidPeriodException,
    NothingToSettleException,
    OverpaymentException,
)
from finance.domain.policies import DamageDepositPolicy, DelinquencyPolicy, PaymentAllocator

NOW = datetime(2026, 11, 29, 12, tzinfo=timezone.utc)


def charge(amount='100.00', **kwargs):
    return Charge(
        debt_id=kwargs.pop('debt_id', 1),
        rental_id=1,
        customer_id=41,
        charge_type=kwargs.pop('charge_type', 'RENTAL_BASE'),
        amount=amount,
        **kwargs,
    )


def fine(amount='50.00', **kwargs):
    return Fine(
        debt_id=kwargs.pop('debt_id', 2),
        rental_id=1,
        customer_id=41,
        fine_type=kwargs.pop('fine_type', 'LATE'),
        amount=amount,
        **kwargs,
    )


class DebtTests(SimpleTestCase):
    def test_charge_and_fine_are_polymorphic_debts(self):
        debts: list[Debt] = [charge(), fine()]

        self.assertEqual([d.kind for d in debts], ['CHARGE', 'FINE'])
        self.assertEqual([d.is_penalty for d in debts], [False, True])
        self.assertEqual(debts[1].description, 'Multa por atraso na devolução')

    def test_amount_is_rounded_to_cents(self):
        self.assertEqual(charge('10.005').amount, Decimal('10.01'))

    def test_amount_must_be_positive(self):
        with self.assertRaises(InvalidAmountException):
            charge('0.00')

    def test_partial_payment_keeps_debt_pending(self):
        debt = charge('100.00')

        applied = debt.pay(Decimal('30.00'), at=NOW)

        self.assertEqual(applied, Decimal('30.00'))
        self.assertEqual(debt.outstanding, Decimal('70.00'))
        self.assertEqual(debt.status, DebtStatus.PENDING)
        self.assertIsNone(debt.paid_at)

    def test_full_payment_marks_debt_paid(self):
        debt = fine('50.00')

        applied = debt.pay(Decimal('80.00'), at=NOW)

        self.assertEqual(applied, Decimal('50.00'))
        self.assertEqual(debt.status, DebtStatus.PAID)
        self.assertEqual(debt.paid_at, NOW)

    def test_paid_debt_cannot_be_paid_again(self):
        debt = fine('50.00', amount_paid='50.00')

        with self.assertRaises(DebtAlreadyPaidException):
            debt.pay(Decimal('1.00'), at=NOW)

    def test_state_is_encapsulated(self):
        debt = charge()

        with self.assertRaises(AttributeError):
            debt.amount_paid = Decimal('100.00')


class DepositTests(SimpleTestCase):
    def test_hold_apply_and_release(self):
        deposit = Deposit(rental_id=1)
        deposit.hold(Decimal('300.00'))

        self.assertTrue(deposit.is_sufficient(Decimal('300.00')))
        self.assertEqual(deposit.apply(Decimal('120.00')), Decimal('120.00'))
        self.assertEqual(deposit.available, Decimal('180.00'))
        self.assertEqual(deposit.release(), Decimal('180.00'))
        self.assertEqual(deposit.available, Decimal('0.00'))

    def test_apply_never_exceeds_available(self):
        deposit = Deposit(rental_id=1, amount_held='100.00')

        self.assertEqual(deposit.apply(Decimal('250.00')), Decimal('100.00'))

    def test_insufficient_deposit(self):
        self.assertFalse(Deposit(rental_id=1, amount_held='299.99').is_sufficient('300.00'))


class DelinquencyPolicyTests(SimpleTestCase):
    def test_customer_with_pending_debt_cannot_rent(self):
        with self.assertRaises(DelinquentCustomerException) as context:
            DelinquencyPolicy().ensure_can_rent([charge('100.00'), fine('50.00')])

        self.assertEqual(context.exception.fields['pending_amount'], '150.00')

    def test_customer_with_everything_paid_can_rent(self):
        paid = charge('100.00', amount_paid='100.00')

        DelinquencyPolicy().ensure_can_rent([paid])
        self.assertFalse(DelinquencyPolicy().is_delinquent([paid]))


class DamageDepositPolicyTests(SimpleTestCase):
    def test_damage_smaller_than_deposit_is_fully_covered(self):
        split = DamageDepositPolicy().split(Decimal('200.00'), Decimal('300.00'))

        self.assertEqual(split.from_deposit, Decimal('200.00'))
        self.assertEqual(split.excess, Decimal('0.00'))

    def test_damage_above_deposit_leaves_excess_as_fine(self):
        split = DamageDepositPolicy().split(Decimal('450.00'), Decimal('300.00'))

        self.assertEqual(split.from_deposit, Decimal('300.00'))
        self.assertEqual(split.excess, Decimal('150.00'))

    def test_without_deposit_everything_is_excess(self):
        split = DamageDepositPolicy().split(Decimal('80.00'), Decimal('0.00'))

        self.assertEqual(split.excess, Decimal('80.00'))


class PaymentAllocatorTests(SimpleTestCase):
    def test_allocates_oldest_first_with_partial_last(self):
        first, second = charge('100.00', debt_id=1), fine('50.00', debt_id=2)

        allocations = PaymentAllocator().allocate(Decimal('120.00'), [first, second], at=NOW)

        self.assertEqual([a.amount for a in allocations], [Decimal('100.00'), Decimal('20.00')])
        self.assertFalse(first.is_pending)
        self.assertEqual(second.outstanding, Decimal('30.00'))

    def test_overpayment_is_rejected(self):
        with self.assertRaises(OverpaymentException):
            PaymentAllocator().allocate(Decimal('150.01'), [charge('150.00')], at=NOW)

    def test_nothing_to_settle(self):
        with self.assertRaises(NothingToSettleException):
            PaymentAllocator().allocate(Decimal('10.00'), [], at=NOW)


class BillingCalculatorTests(SimpleTestCase):
    def test_revenue_excludes_held_deposits_and_out_of_period(self):
        start = datetime(2026, 11, 1, tzinfo=timezone.utc)
        end = datetime(2026, 12, 1, tzinfo=timezone.utc)
        payments = [
            ReceivedPayment(Decimal('100.00'), 'PIX', False, datetime(2026, 11, 5, tzinfo=timezone.utc)),
            ReceivedPayment(Decimal('50.10'), 'CARD', False, datetime(2026, 11, 6, tzinfo=timezone.utc)),
            ReceivedPayment(Decimal('80.00'), 'DEPOSIT', False, datetime(2026, 11, 7, tzinfo=timezone.utc)),
            ReceivedPayment(Decimal('300.00'), 'CARD', True, datetime(2026, 11, 7, tzinfo=timezone.utc)),
            ReceivedPayment(Decimal('999.00'), 'PIX', False, datetime(2026, 12, 1, tzinfo=timezone.utc)),
        ]

        report = BillingCalculator().build(payments, branch_id=1, start=start, end=end)

        self.assertEqual(report.revenue_total, Decimal('230.10'))
        self.assertEqual(report.revenue_by_method['PIX'], Decimal('100.00'))
        self.assertEqual(report.revenue_by_method['DEPOSIT'], Decimal('80.00'))
        self.assertEqual(report.deposits_held_total, Decimal('300.00'))
        self.assertEqual(report.payment_count, 3)

    def test_invalid_period(self):
        with self.assertRaises(InvalidPeriodException):
            BillingCalculator().build([], branch_id=None, start=NOW, end=NOW)
