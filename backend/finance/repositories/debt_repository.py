from finance.domain.debt import Charge, Debt, Fine
from finance.domain.enums import DebtStatus
from finance.models import Charge as ChargeModel
from finance.models import Fine as FineModel


class DebtRepository:
    """Persiste cobranças e multas, devolvendo sempre entidades de domínio."""

    # ---------- leitura ----------
    def get_fine(self, fine_id: int) -> Fine | None:
        model = FineModel.objects.filter(pk=fine_id).first()
        return self._fine(model) if model else None

    def list_fines(
        self,
        *,
        customer_id: int | None = None,
        rental_id: int | None = None,
        branch_id: int | None = None,
        status: str | None = None,
    ) -> list[Fine]:
        queryset = FineModel.objects.all()
        if customer_id is not None:
            queryset = queryset.filter(customer_id=customer_id)
        if rental_id is not None:
            queryset = queryset.filter(rental_id=rental_id)
        if branch_id is not None:
            queryset = queryset.filter(branch_id=branch_id)
        if status is not None:
            queryset = queryset.filter(status=status)
        return [self._fine(model) for model in queryset.order_by('-created_at', '-pk')]

    def open_debts_for_rental(self, rental_id: int) -> list[Debt]:
        """Cobranças primeiro, depois multas; cada grupo do mais antigo ao mais novo."""
        charges = ChargeModel.objects.filter(rental_id=rental_id, status=DebtStatus.PENDING)
        fines = FineModel.objects.filter(rental_id=rental_id, status=DebtStatus.PENDING)
        return [self._charge(m) for m in charges.order_by('created_at', 'pk')] + [
            self._fine(m) for m in fines.order_by('created_at', 'pk')
        ]

    def open_debts_for_customer(self, customer_id: int) -> list[Debt]:
        charges = ChargeModel.objects.filter(customer_id=customer_id, status=DebtStatus.PENDING)
        fines = FineModel.objects.filter(customer_id=customer_id, status=DebtStatus.PENDING)
        return [self._charge(m) for m in charges] + [self._fine(m) for m in fines]

    # ---------- escrita ----------
    def add_charge(self, charge: Charge) -> Charge:
        model = ChargeModel.objects.create(
            rental_id=charge.rental_id,
            customer_id=charge.customer_id,
            branch_id=charge.branch_id,
            charge_type=charge.charge_type.value,
            amount=charge.amount,
            amount_paid=charge.amount_paid,
            status=charge.status.value,
            paid_at=charge.paid_at,
        )
        return self._charge(model)

    def add_fine(self, fine: Fine) -> FineModel:
        return FineModel.objects.create(
            rental_id=fine.rental_id,
            customer_id=fine.customer_id,
            branch_id=fine.branch_id,
            fine_type=fine.fine_type.value,
            amount=fine.amount,
            amount_paid=fine.amount_paid,
            status=fine.status.value,
            paid_at=fine.paid_at,
        )

    def save_payment_state(self, debt: Debt) -> None:
        model = ChargeModel if isinstance(debt, Charge) else FineModel
        model.objects.filter(pk=debt.debt_id).update(
            amount_paid=debt.amount_paid,
            status=debt.status.value,
            paid_at=debt.paid_at,
        )

    # ---------- conversão ----------
    @staticmethod
    def _charge(model: ChargeModel) -> Charge:
        return Charge(
            debt_id=model.pk,
            rental_id=model.rental_id,
            customer_id=model.customer_id,
            branch_id=model.branch_id,
            charge_type=model.charge_type,
            amount=model.amount,
            amount_paid=model.amount_paid,
            created_at=model.created_at,
            paid_at=model.paid_at,
        )

    @staticmethod
    def _fine(model: FineModel) -> Fine:
        return Fine(
            debt_id=model.pk,
            rental_id=model.rental_id,
            customer_id=model.customer_id,
            branch_id=model.branch_id,
            fine_type=model.fine_type,
            amount=model.amount,
            amount_paid=model.amount_paid,
            created_at=model.created_at,
            paid_at=model.paid_at,
        )
