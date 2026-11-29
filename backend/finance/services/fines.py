from dataclasses import dataclass
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from accounts.domain.employee import Employee
from finance.domain.debt import Charge, Fine
from finance.domain.enums import ChargeType, FineType
from finance.domain.exceptions import FineNotFoundException
from finance.domain.policies import DamageDepositPolicy
from finance.models import Fine as FineModel
from finance.models import Payment
from finance.repositories.debt_repository import DebtRepository
from finance.repositories.payment_repository import DepositRepository, PaymentRepository
from finance.services.access import ensure_actor_can_operate
from finance.services.finance import PaymentService, _customer_method
from finance.services.ports import RentalDirectory, RentalsRentalDirectory

ZERO = Decimal('0.00')


@dataclass(frozen=True)
class DamageSettlement:
    damage_cost: Decimal
    from_deposit: Decimal
    fine: FineModel | None


class FineService:
    def __init__(
        self,
        *,
        debts: DebtRepository | None = None,
        deposits: DepositRepository | None = None,
        payments: PaymentRepository | None = None,
        rentals: RentalDirectory | None = None,
        damage_policy: DamageDepositPolicy | None = None,
    ) -> None:
        self.debts = debts or DebtRepository()
        self.deposits = deposits or DepositRepository()
        self.payments = payments or PaymentRepository()
        self.rentals = rentals or RentalsRentalDirectory()
        self.damage_policy = damage_policy or DamageDepositPolicy()

    # ---------- contrato consumido pelo rentals ----------
    def create(
        self,
        rental_id: int,
        customer_id: int,
        fine_type: str,
        amount: Decimal,
    ) -> FineModel:
        return self.debts.add_fine(
            Fine(
                debt_id=None,
                rental_id=rental_id,
                customer_id=customer_id,
                branch_id=self._branch_of(rental_id),
                fine_type=fine_type,
                amount=amount,
            )
        )

    # ---------- regra 12 ----------
    def register_damage(
        self,
        rental_id: int,
        customer_id: int,
        damage_cost: Decimal,
    ) -> DamageSettlement:
        """Abate a avaria da caução disponível; só o excedente vira multa DAMAGE."""
        with transaction.atomic():
            deposit = self.deposits.get(rental_id)
            split = self.damage_policy.split(damage_cost, deposit.available)
            branch_id = self._branch_of(rental_id)

            if split.from_deposit > ZERO:
                charge = self.debts.add_charge(
                    Charge(
                        debt_id=None,
                        rental_id=rental_id,
                        customer_id=customer_id,
                        branch_id=branch_id,
                        charge_type=ChargeType.DAMAGE_REPAIR,
                        amount=split.from_deposit,
                    )
                )
                self._payment_service().apply_deposit(rental_id, [charge], split.from_deposit)

            fine = None
            if split.excess > ZERO:
                fine = self.create(rental_id, customer_id, FineType.DAMAGE, split.excess)

            return DamageSettlement(
                damage_cost=split.from_deposit + split.excess,
                from_deposit=split.from_deposit,
                fine=fine,
            )

    # ---------- API ----------
    def pay(self, fine_id: int, method: str, *, actor: Employee | None = None) -> Payment:
        parsed_method = _customer_method(method)
        with transaction.atomic():
            fine = self.debts.get_fine(fine_id)
            if fine is None:
                raise FineNotFoundException()
            ensure_actor_can_operate(actor, fine.branch_id)
            amount = fine.outstanding
            fine.pay(amount, at=timezone.now())
            self.debts.save_payment_state(fine)
            return self.payments.create(
                rental_id=fine.rental_id,
                customer_id=fine.customer_id,
                branch_id=fine.branch_id,
                amount=amount,
                method=parsed_method.value,
            )

    def list(self, **filters) -> list[Fine]:
        return self.debts.list_fines(**filters)

    def _payment_service(self) -> PaymentService:
        return PaymentService(
            payments=self.payments,
            deposits=self.deposits,
            debts=self.debts,
            rentals=self.rentals,
        )

    def _branch_of(self, rental_id: int) -> int | None:
        info = self.rentals.lookup(rental_id)
        return info.branch_id if info else None
