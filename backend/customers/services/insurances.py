from decimal import Decimal

from core.domain.money import to_money
from customers.exceptions import InsuranceNotFoundException
from customers.models import Insurance


class InsuranceService:
    def calculate_customer_damage_cost(
        self,
        insurance_id: int | None,
        damage_value: Decimal,
    ) -> Decimal:
        if insurance_id is None:
            return to_money(damage_value)
        try:
            insurance = Insurance.objects.get(pk=insurance_id).get_real()
        except Insurance.DoesNotExist as exc:
            raise InsuranceNotFoundException() from exc
        return insurance.calculate_customer_damage_cost(damage_value)
