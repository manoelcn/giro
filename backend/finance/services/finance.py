from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from accounts.domain.employee import Employee
from core.domain.money import to_money
from finance.domain.debt import Charge, Debt
from finance.domain.deposit import Deposit
from finance.domain.enums import CUSTOMER_PAYMENT_METHODS, PaymentMethod
from finance.domain.exceptions import InvalidAmountException, InvalidPaymentMethodException
from finance.domain.policies import DelinquencyPolicy, PaymentAllocator
from finance.models import Payment
from finance.repositories.debt_repository import DebtRepository
from finance.repositories.payment_repository import DepositRepository, PaymentRepository
from finance.services.access import ensure_actor_can_operate
from finance.services.ports import RentalDirectory, RentalsRentalDirectory

ZERO = Decimal('0.00')


def _customer_method(method: str) -> PaymentMethod:
    try:
        parsed = PaymentMethod(method)
    except ValueError as exc:
        raise InvalidPaymentMethodException() from exc
    if parsed not in CUSTOMER_PAYMENT_METHODS:
        raise InvalidPaymentMethodException()
    return parsed


def _positive(amount: Decimal | int | str) -> Decimal:
    value = to_money(amount)
    if value <= ZERO:
        raise InvalidAmountException()
    return value


class PaymentService:
    def __init__(
        self,
        *,
        payments: PaymentRepository | None = None,
        deposits: DepositRepository | None = None,
        debts: DebtRepository | None = None,
        rentals: RentalDirectory | None = None,
        allocator: PaymentAllocator | None = None,
    ) -> None:
        self.payments = payments or PaymentRepository()
        self.deposits = deposits or DepositRepository()
        self.debts = debts or DebtRepository()
        self.rentals = rentals or RentalsRentalDirectory()
        self.allocator = allocator or PaymentAllocator()

    # ---------- contratos consumidos pelo rentals ----------
    def register_deposit(self, rental_id: int, amount: Decimal, method: str) -> Payment:
        value = _positive(amount)
        parsed_method = _customer_method(method)
        info = self.rentals.lookup(rental_id)
        customer_id = info.customer_id if info else None
        branch_id = info.branch_id if info else None
        with transaction.atomic():
            deposit = self.deposits.get(rental_id)
            deposit.hold(value)
            self.deposits.save(deposit, customer_id=customer_id, branch_id=branch_id)
            return self.payments.create(
                rental_id=rental_id,
                customer_id=customer_id,
                branch_id=branch_id,
                amount=value,
                method=parsed_method.value,
                is_deposit=True,
            )

    def is_deposit_paid(self, rental_id: int, minimum_amount: Decimal) -> bool:
        return self.deposits.get(rental_id).is_sufficient(minimum_amount)

    def settle(self, rental_id: int, amount: Decimal, method: str) -> Payment:
        value = _positive(amount)
        parsed_method = _customer_method(method)
        now = timezone.now()
        with transaction.atomic():
            open_debts = self.debts.open_debts_for_rental(rental_id)
            allocations = self.allocator.allocate(value, open_debts, at=now)
            for allocation in allocations:
                self.debts.save_payment_state(allocation.debt)
            first = open_debts[0]
            return self.payments.create(
                rental_id=rental_id,
                customer_id=first.customer_id,
                branch_id=first.branch_id or self._branch_of(rental_id),
                amount=value,
                method=parsed_method.value,
            )

    def create_pending_charge(
        self,
        rental_id: int,
        customer_id: int,
        charge_type: str,
        amount: Decimal,
    ) -> int:
        charge = self.debts.add_charge(
            Charge(
                debt_id=None,
                rental_id=rental_id,
                customer_id=customer_id,
                branch_id=self._branch_of(rental_id),
                charge_type=charge_type,
                amount=amount,
            )
        )
        return charge.debt_id

    def close_deposit(self, rental_id: int, amount_due: Decimal) -> Decimal:
        """Abate a caução do saldo; se quitar tudo, devolve o restante ao cliente."""
        now = timezone.now()
        with transaction.atomic():
            deposit = self.deposits.get(rental_id)
            open_debts = self.debts.open_debts_for_rental(rental_id)
            outstanding = sum((debt.outstanding for debt in open_debts), ZERO)
            to_apply = min(deposit.available, outstanding, max(to_money(amount_due), ZERO))
            if to_apply > ZERO:
                self._pay_with_deposit(deposit, open_debts, to_apply, at=now)
            balance_after = outstanding - to_apply
            if balance_after == ZERO:
                deposit.release()
            if deposit.amount_held > ZERO:
                self.deposits.save(deposit)
            return balance_after

    # ---------- uso interno do módulo / API ----------
    def apply_deposit(self, rental_id: int, debts: list[Debt], amount: Decimal) -> Decimal:
        """Usa a caução disponível para pagar `debts` (até `amount`). Devolve o valor usado."""
        deposit = self.deposits.get(rental_id)
        to_apply = min(deposit.available, to_money(amount))
        if to_apply > ZERO:
            self._pay_with_deposit(deposit, debts, to_apply, at=timezone.now())
        self.deposits.save(deposit)
        return to_apply

    def register_payment(
        self,
        *,
        rental_id: int,
        amount: Decimal,
        method: str,
        is_deposit: bool,
        actor: Employee | None,
    ) -> Payment:
        ensure_actor_can_operate(actor, self._branch_of(rental_id))
        if is_deposit:
            return self.register_deposit(rental_id, amount, method)
        return self.settle(rental_id, amount, method)

    def list(
        self,
        *,
        rental_id: int | None = None,
        customer_id: int | None = None,
        branch_id: int | None = None,
    ):
        return self.payments.list(rental_id=rental_id, customer_id=customer_id, branch_id=branch_id)

    def _pay_with_deposit(
        self,
        deposit: Deposit,
        debts: list[Debt],
        amount: Decimal,
        *,
        at: datetime,
    ) -> None:
        deposit.apply(amount)
        allocations = self.allocator.allocate(amount, debts, at=at)
        for allocation in allocations:
            self.debts.save_payment_state(allocation.debt)
        reference = allocations[0].debt
        self.payments.create(
            rental_id=deposit.rental_id,
            customer_id=reference.customer_id,
            branch_id=reference.branch_id or self._branch_of(deposit.rental_id),
            amount=amount,
            method=PaymentMethod.DEPOSIT.value,
        )

    def _branch_of(self, rental_id: int) -> int | None:
        info = self.rentals.lookup(rental_id)
        return info.branch_id if info else None


@dataclass(frozen=True)
class RentalStatement:
    rental_id: int
    debts: list[Debt]
    balance_due: Decimal
    deposit_held: Decimal
    deposit_available: Decimal


class FinanceQuery:
    def __init__(
        self,
        *,
        debts: DebtRepository | None = None,
        deposits: DepositRepository | None = None,
        rentals: RentalDirectory | None = None,
        policy: DelinquencyPolicy | None = None,
    ) -> None:
        self.debts = debts or DebtRepository()
        self.deposits = deposits or DepositRepository()
        self.rentals = rentals or RentalsRentalDirectory()
        self.policy = policy or DelinquencyPolicy()

    def customer_has_pending(self, customer_id: int) -> bool:
        return self.policy.is_delinquent(self.debts.open_debts_for_customer(customer_id))

    def ensure_customer_can_rent(self, customer_id: int) -> None:
        self.policy.ensure_can_rent(self.debts.open_debts_for_customer(customer_id))

    def balance_due(self, rental_id: int) -> Decimal:
        return sum(
            (debt.outstanding for debt in self.debts.open_debts_for_rental(rental_id)),
            ZERO,
        )

    def statement(self, rental_id: int, *, actor: Employee | None = None) -> RentalStatement:
        info = self.rentals.lookup(rental_id)
        ensure_actor_can_operate(actor, info.branch_id if info else None)
        debts = self.debts.open_debts_for_rental(rental_id)
        deposit = self.deposits.get(rental_id)
        return RentalStatement(
            rental_id=rental_id,
            debts=debts,
            balance_due=sum((debt.outstanding for debt in debts), ZERO),
            deposit_held=deposit.amount_held,
            deposit_available=deposit.available,
        )
