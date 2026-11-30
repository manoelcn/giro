from datetime import datetime

from core.domain.money import to_money
from customers.services import QuoteService
from rentals.services.ports import Quote, VehicleService


class RentalQuoteAdapter:
    def __init__(
        self,
        *,
        vehicle_service: VehicleService,
        quote_service: QuoteService | None = None,
    ) -> None:
        self.vehicle_service = vehicle_service
        self.quote_service = quote_service or QuoteService()

    def calculate(
        self,
        *,
        customer_id: int,
        vehicle_id: int,
        starts_at: datetime,
        expected_return_at: datetime,
        pickup_branch_id: int,
        return_branch_id: int,
        insurance_id: int | None,
    ) -> Quote:
        del pickup_branch_id, return_branch_id
        duration = expected_return_at - starts_at
        days = max(
            1,
            duration.days + bool(duration.seconds or duration.microseconds),
        )
        terms = self.vehicle_service.get_rental_terms(vehicle_id)
        breakdown = self.quote_service.simulate(
            daily_rate=terms.daily_rate,
            insurance_id=insurance_id,
            customer_id=customer_id,
            days=days,
        )
        return Quote(
            daily_rate=to_money(breakdown.daily_rate),
            first_day_amount=to_money(
                breakdown.daily_rate + breakdown.insurance_daily_cost
            ),
            quoted_total=to_money(breakdown.total),
        )
