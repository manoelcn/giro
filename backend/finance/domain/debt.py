from abc import ABC, abstractmethod
from datetime import datetime
from decimal import Decimal

from core.domain.money import to_money
from finance.domain.enums import ChargeType, DebtStatus, FineType
from finance.domain.exceptions import DebtAlreadyPaidException, InvalidAmountException

ZERO = Decimal('0.00')


class Debt(ABC):
    """Tudo que o cliente deve. Estado só muda por `pay()`."""

    def __init__(
        self,
        *,
        debt_id: int | None,
        rental_id: int,
        customer_id: int,
        amount: Decimal | int | str,
        branch_id: int | None = None,
        amount_paid: Decimal | int | str = ZERO,
        created_at: datetime | None = None,
        paid_at: datetime | None = None,
    ) -> None:
        amount = to_money(amount)
        amount_paid = to_money(amount_paid)
        if amount <= ZERO:
            raise InvalidAmountException()
        if amount_paid < ZERO or amount_paid > amount:
            raise InvalidAmountException('Valor pago inconsistente com o valor devido.')
        self._debt_id = debt_id
        self._rental_id = rental_id
        self._customer_id = customer_id
        self._branch_id = branch_id
        self._amount = amount
        self._amount_paid = amount_paid
        self._created_at = created_at
        self._paid_at = paid_at

    @property
    def debt_id(self) -> int | None:
        return self._debt_id

    @property
    def rental_id(self) -> int:
        return self._rental_id

    @property
    def customer_id(self) -> int:
        return self._customer_id

    @property
    def branch_id(self) -> int | None:
        return self._branch_id

    @property
    def amount(self) -> Decimal:
        return self._amount

    @property
    def amount_paid(self) -> Decimal:
        return self._amount_paid

    @property
    def outstanding(self) -> Decimal:
        return self._amount - self._amount_paid

    @property
    def status(self) -> DebtStatus:
        return DebtStatus.PAID if self.outstanding == ZERO else DebtStatus.PENDING

    @property
    def is_pending(self) -> bool:
        return self.status == DebtStatus.PENDING

    @property
    def created_at(self) -> datetime | None:
        return self._created_at

    @property
    def paid_at(self) -> datetime | None:
        return self._paid_at

    def pay(self, value: Decimal | int | str, *, at: datetime) -> Decimal:
        """Abate até `value` do saldo; devolve quanto foi efetivamente abatido."""
        if not self.is_pending:
            raise DebtAlreadyPaidException()
        value = to_money(value)
        if value <= ZERO:
            raise InvalidAmountException()
        applied = min(value, self.outstanding)
        self._amount_paid += applied
        if not self.is_pending:
            self._paid_at = at
        return applied

    @property
    @abstractmethod
    def kind(self) -> str: ...

    @property
    @abstractmethod
    def description(self) -> str: ...

    @property
    @abstractmethod
    def is_penalty(self) -> bool: ...


class Charge(Debt):
    _DESCRIPTIONS = {
        ChargeType.RENTAL_BASE: 'Diárias da locação',
        ChargeType.INTER_BRANCH_RETURN: 'Taxa de devolução em outra filial',
        ChargeType.CANCELLATION: 'Taxa de cancelamento',
        ChargeType.DAMAGE_REPAIR: 'Avaria abatida da caução',
    }

    def __init__(self, *, charge_type: str, **kwargs) -> None:
        self._charge_type = ChargeType(charge_type)
        super().__init__(**kwargs)

    @property
    def charge_type(self) -> ChargeType:
        return self._charge_type

    @property
    def kind(self) -> str:
        return 'CHARGE'

    @property
    def description(self) -> str:
        return self._DESCRIPTIONS[self._charge_type]

    @property
    def is_penalty(self) -> bool:
        return False


class Fine(Debt):
    _DESCRIPTIONS = {
        FineType.LATE: 'Multa por atraso na devolução',
        FineType.DAMAGE: 'Multa por avaria (excedente da caução)',
    }

    def __init__(self, *, fine_type: str, **kwargs) -> None:
        self._fine_type = FineType(fine_type)
        super().__init__(**kwargs)

    @property
    def fine_type(self) -> FineType:
        return self._fine_type

    @property
    def kind(self) -> str:
        return 'FINE'

    @property
    def description(self) -> str:
        return self._DESCRIPTIONS[self._fine_type]

    @property
    def is_penalty(self) -> bool:
        return True
