from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from core.domain.money import to_money
from finance.domain.debt import Debt
from finance.domain.exceptions import (
    DelinquentCustomerException,
    InvalidAmountException,
    NothingToSettleException,
    OverpaymentException,
)

ZERO = Decimal('0.00')


class DelinquencyPolicy:
    """Regra 4: cliente com pagamento ou multa pendente não pode locar."""

    def is_delinquent(self, debts: Iterable[Debt]) -> bool:
        return any(debt.is_pending for debt in debts)

    def ensure_can_rent(self, debts: Iterable[Debt]) -> None:
        pending = [debt for debt in debts if debt.is_pending]
        if pending:
            total = sum((debt.outstanding for debt in pending), ZERO)
            raise DelinquentCustomerException(
                f'O cliente possui R$ {total:.2f} em pagamentos ou multas pendentes.',
                fields={'pending_amount': format(total, '.2f')},
            )


@dataclass(frozen=True)
class DamageSplit:
    from_deposit: Decimal
    excess: Decimal


class DamageDepositPolicy:
    """Regra 12: avaria é abatida da caução; o excedente vira multa."""

    def split(self, damage_cost: Decimal | int | str, available_deposit: Decimal) -> DamageSplit:
        cost = to_money(damage_cost)
        if cost <= ZERO:
            raise InvalidAmountException('O custo da avaria deve ser maior que zero.')
        from_deposit = min(cost, max(to_money(available_deposit), ZERO))
        return DamageSplit(from_deposit=from_deposit, excess=cost - from_deposit)


@dataclass(frozen=True)
class Allocation:
    debt: Debt
    amount: Decimal


class PaymentAllocator:
    """Distribui um pagamento entre as dívidas abertas, das mais antigas para as mais novas."""

    def allocate(
        self,
        amount: Decimal | int | str,
        debts: Sequence[Debt],
        *,
        at: datetime,
        allow_partial_cover: bool = False,
    ) -> list[Allocation]:
        remaining = to_money(amount)
        if remaining <= ZERO:
            raise InvalidAmountException()
        pending = [debt for debt in debts if debt.is_pending]
        if not pending:
            raise NothingToSettleException()
        total = sum((debt.outstanding for debt in pending), ZERO)
        if remaining > total and not allow_partial_cover:
            raise OverpaymentException(
                f'O saldo devedor é R$ {total:.2f}.',
                fields={'balance_due': format(total, '.2f')},
            )

        allocations = []
        for debt in pending:
            if remaining == ZERO:
                break
            applied = debt.pay(remaining, at=at)
            allocations.append(Allocation(debt=debt, amount=applied))
            remaining -= applied
        return allocations
