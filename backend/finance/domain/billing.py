from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal

from core.domain.money import to_money
from finance.domain.enums import PaymentMethod
from finance.domain.exceptions import InvalidPeriodException

ZERO = Decimal('0.00')


@dataclass(frozen=True)
class ReceivedPayment:
    amount: Decimal
    method: str
    is_deposit: bool
    received_at: datetime


@dataclass(frozen=True)
class BillingReport:
    branch_id: int | None
    start: datetime
    end: datetime
    revenue_total: Decimal
    revenue_by_method: dict[str, Decimal] = field(default_factory=dict)
    payment_count: int = 0
    deposits_held_total: Decimal = ZERO


class BillingCalculator:
    """Faturamento = dinheiro recebido por quitação de dívidas (inclui caução abatida).

    Caução apenas retida não é receita: ela é uma garantia e pode ser devolvida.
    """

    def build(
        self,
        payments: Iterable[ReceivedPayment],
        *,
        branch_id: int | None,
        start: datetime,
        end: datetime,
    ) -> BillingReport:
        if end <= start:
            raise InvalidPeriodException()
        by_method = {method.value: ZERO for method in PaymentMethod}
        deposits_held = ZERO
        count = 0
        for payment in payments:
            if not (start <= payment.received_at < end):
                continue
            amount = to_money(payment.amount)
            if payment.is_deposit:
                deposits_held += amount
                continue
            by_method[payment.method] = by_method.get(payment.method, ZERO) + amount
            count += 1
        return BillingReport(
            branch_id=branch_id,
            start=start,
            end=end,
            revenue_total=sum(by_method.values(), ZERO),
            revenue_by_method=by_method,
            payment_count=count,
            deposits_held_total=deposits_held,
        )
