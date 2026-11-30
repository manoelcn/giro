from decimal import Decimal

from core.domain.money import to_money
from finance.domain.exceptions import InvalidAmountException

ZERO = Decimal('0.00')


class Deposit:
    """Caução: retida na retirada, abatida de dívidas e devolvida no fechamento."""

    def __init__(
        self,
        *,
        rental_id: int,
        amount_held: Decimal | int | str = ZERO,
        amount_applied: Decimal | int | str = ZERO,
        amount_released: Decimal | int | str = ZERO,
    ) -> None:
        self._rental_id = rental_id
        self._amount_held = to_money(amount_held)
        self._amount_applied = to_money(amount_applied)
        self._amount_released = to_money(amount_released)

    @property
    def rental_id(self) -> int:
        return self._rental_id

    @property
    def amount_held(self) -> Decimal:
        return self._amount_held

    @property
    def amount_applied(self) -> Decimal:
        return self._amount_applied

    @property
    def amount_released(self) -> Decimal:
        return self._amount_released

    @property
    def available(self) -> Decimal:
        return self._amount_held - self._amount_applied - self._amount_released

    def is_sufficient(self, minimum_amount: Decimal | int | str) -> bool:
        return self._amount_held >= to_money(minimum_amount)

    def hold(self, amount: Decimal | int | str) -> None:
        amount = to_money(amount)
        if amount <= ZERO:
            raise InvalidAmountException()
        self._amount_held += amount

    def apply(self, amount: Decimal | int | str) -> Decimal:
        """Usa até `amount` da caução disponível; devolve o valor efetivamente usado."""
        amount = to_money(amount)
        if amount < ZERO:
            raise InvalidAmountException()
        applied = min(amount, self.available)
        self._amount_applied += applied
        return applied

    def release(self) -> Decimal:
        released = self.available
        self._amount_released += released
        return released
