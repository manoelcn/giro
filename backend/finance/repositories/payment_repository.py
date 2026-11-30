from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from django.db.models import QuerySet

from finance.domain.billing import ReceivedPayment
from finance.domain.deposit import Deposit
from finance.models import Deposit as DepositModel
from finance.models import Payment


class PaymentRepository:
    def create(
        self,
        *,
        rental_id: int,
        customer_id: int | None,
        branch_id: int | None,
        amount: Decimal,
        method: str,
        is_deposit: bool = False,
    ) -> Payment:
        return Payment.objects.create(
            rental_id=rental_id,
            customer_id=customer_id,
            branch_id=branch_id,
            amount=amount,
            method=method,
            is_deposit=is_deposit,
            status=Payment.Status.SETTLED,
        )

    def list(
        self,
        *,
        rental_id: int | None = None,
        customer_id: int | None = None,
        branch_id: int | None = None,
    ) -> QuerySet[Payment]:
        queryset = Payment.objects.all()
        if rental_id is not None:
            queryset = queryset.filter(rental_id=rental_id)
        if customer_id is not None:
            queryset = queryset.filter(customer_id=customer_id)
        if branch_id is not None:
            queryset = queryset.filter(branch_id=branch_id)
        return queryset.order_by('-created_at', '-pk')

    def received_between(
        self,
        start: datetime,
        end: datetime,
        *,
        branch_id: int | None,
    ) -> list[ReceivedPayment]:
        queryset = Payment.objects.filter(
            status=Payment.Status.SETTLED,
            created_at__gte=start,
            created_at__lt=end,
        )
        if branch_id is not None:
            queryset = queryset.filter(branch_id=branch_id)
        return [
            ReceivedPayment(
                amount=payment.amount,
                method=payment.method,
                is_deposit=payment.is_deposit,
                received_at=payment.created_at,
            )
            for payment in queryset
        ]


class DepositRepository:
    def get(self, rental_id: int) -> Deposit:
        model = DepositModel.objects.filter(rental_id=rental_id).first()
        if model is None:
            return Deposit(rental_id=rental_id)
        return Deposit(
            rental_id=model.rental_id,
            amount_held=model.amount_held,
            amount_applied=model.amount_applied,
            amount_released=model.amount_released,
        )

    def save(
        self,
        deposit: Deposit,
        *,
        customer_id: int | None = None,
        branch_id: int | None = None,
    ) -> None:
        defaults = {
            'amount_held': deposit.amount_held,
            'amount_applied': deposit.amount_applied,
            'amount_released': deposit.amount_released,
        }
        if customer_id is not None:
            defaults['customer_id'] = customer_id
        if branch_id is not None:
            defaults['branch_id'] = branch_id
        DepositModel.objects.update_or_create(rental_id=deposit.rental_id, defaults=defaults)
