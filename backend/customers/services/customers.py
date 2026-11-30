from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from core.domain.money import to_money
from django.utils import timezone

from customers.exceptions import (
    CustomerNotFoundException,
    ExpiredLicenseException,
    IncompatibleLicenseCategoryException,
    InsuranceNotFoundException,
    MinimumAgeException,
)
from customers.models import Customer, Insurance


def _to_date(moment: datetime | date):
    if isinstance(moment, datetime):
        if timezone.is_aware(moment):
            moment = timezone.localtime(moment)
        return moment.date()
    return moment


class CustomerService:
    def validate_eligibility(
        self,
        customer_id: int,
        required_category: str,
        minimum_age: int,
        start: datetime,
        end: datetime,
    ) -> bool:
        """Aplica as regras 1, 2 e 3; lança exceção se o cliente não puder alugar."""
        try:
            customer = Customer.objects.get(pk=customer_id)
        except Customer.DoesNotExist as exc:
            raise CustomerNotFoundException() from exc
        if customer.status == Customer.Status.BLOCKED:
            return False
        licenses = list(customer.licenses.all())

        if not licenses:
            raise IncompatibleLicenseCategoryException(
                "O cliente não possui CNH cadastrada."
            )

        # Regra 2: categoria da CNH compatível com o veículo.
        compatible = [item for item in licenses if item.allows(required_category)]
        if not compatible:
            raise IncompatibleLicenseCategoryException(
                f"Nenhuma CNH do cliente permite dirigir veículos da categoria "
                f"{required_category}."
            )

        # Regra 1: CNH válida durante todo o período da locação.
        last_day = _to_date(end)
        if not any(item.is_valid_through(last_day) for item in compatible):
            raise ExpiredLicenseException(
                f"A CNH do cliente vence antes do fim da locação "
                f"({last_day.strftime('%d/%m/%Y')})."
            )

        # Regra 3: idade mínima na data de retirada.
        age = customer.age_on(_to_date(start))
        if age < minimum_age:
            raise MinimumAgeException(
                f"A idade mínima para este veículo é {minimum_age} anos "
                f"(o cliente tem {age})."
            )

        return True

    def register_completed_rental(self, customer_id: int) -> None:
        customer = Customer.objects.get(pk=customer_id)
        customer.completed_rentals += 1
        customer.save(update_fields=("completed_rentals",))


# Regra 8: descontos por duração e por fidelidade.
LONG_RENTAL_MIN_DAYS = 7
LONG_RENTAL_DISCOUNT_PERCENT = Decimal("10.00")
LOYALTY_MIN_RENTALS = 5
LOYALTY_DISCOUNT_PERCENT = Decimal("5.00")


@dataclass(frozen=True)
class QuoteBreakdown:
    days: int
    daily_rate: Decimal
    insurance_daily_cost: Decimal
    subtotal: Decimal
    duration_discount_percent: Decimal
    loyalty_discount_percent: Decimal
    discount_percent: Decimal
    discount_amount: Decimal
    total: Decimal


class QuoteService:
    def simulate(
        self,
        daily_rate: Decimal,
        insurance_id: int | None,
        customer_id: int,
        days: int,
    ) -> QuoteBreakdown:
        """Monta o orçamento detalhado: diária + seguro, menos os descontos."""
        if days < 1:
            raise ValueError("A locação deve ter pelo menos 1 dia.")

        try:
            customer = Customer.objects.get(pk=customer_id)
        except Customer.DoesNotExist as exc:
            raise CustomerNotFoundException() from exc

        insurance_cost = Decimal("0.00")
        if insurance_id is not None:
            try:
                insurance = Insurance.objects.get(pk=insurance_id).get_real()
            except Insurance.DoesNotExist as exc:
                raise InsuranceNotFoundException() from exc
            insurance_cost = insurance.calculate_daily_cost()

        daily_rate = to_money(daily_rate)
        subtotal = to_money((daily_rate + insurance_cost) * days)

        duration_percent = (
            LONG_RENTAL_DISCOUNT_PERCENT
            if days >= LONG_RENTAL_MIN_DAYS
            else Decimal("0.00")
        )
        loyalty_percent = (
            LOYALTY_DISCOUNT_PERCENT
            if customer.completed_rentals >= LOYALTY_MIN_RENTALS
            else Decimal("0.00")
        )
        discount_percent = duration_percent + loyalty_percent
        discount_amount = to_money(subtotal * discount_percent / Decimal("100"))

        return QuoteBreakdown(
            days=days,
            daily_rate=daily_rate,
            insurance_daily_cost=to_money(insurance_cost),
            subtotal=subtotal,
            duration_discount_percent=duration_percent,
            loyalty_discount_percent=loyalty_percent,
            discount_percent=discount_percent,
            discount_amount=discount_amount,
            total=to_money(subtotal - discount_amount),
        )

    def calculate(
        self,
        daily_rate: Decimal,
        insurance_id: int | None,
        customer_id: int,
        days: int,
    ) -> Decimal:
        return self.simulate(daily_rate, insurance_id, customer_id, days).total
