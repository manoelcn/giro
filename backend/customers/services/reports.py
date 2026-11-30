from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from core.domain.money import to_money
from customers.exceptions import CustomerNotFoundException
from customers.models import Customer
from fleet.models import Vehicle
from rentals.domain.enums import RentalStatus
from rentals.models import Rental


class CustomerRentalReportService:
    def history(self, customer_id: int) -> tuple[Customer, list[dict]]:
        customer = Customer.objects.filter(pk=customer_id).first()
        if customer is None:
            raise CustomerNotFoundException()
        rentals = Rental.objects.select_related("reservation").filter(
            reservation__customer_id=customer_id
        ).order_by("-reservation__starts_at", "-pk")
        return customer, self._rental_rows(rentals)

    def overdue(self, *, now=None) -> list[dict]:
        current_time = now or timezone.now()
        grace_end = current_time - timedelta(hours=1)
        rentals = Rental.objects.select_related("reservation").filter(
            status__in=(RentalStatus.PICKED_UP, RentalStatus.OVERDUE),
            reservation__expected_return_at__lt=grace_end,
        ).order_by("reservation__expected_return_at", "pk")
        rentals = list(rentals)
        rows = self._rental_rows(rentals)
        customers = Customer.objects.in_bulk(
            {rental.reservation.customer_id for rental in rentals}
        )
        for row, rental in zip(rows, rentals, strict=True):
            elapsed = current_time - (
                rental.reservation.expected_return_at + timedelta(hours=1)
            )
            overdue_days = max(
                1,
                elapsed.days + bool(elapsed.seconds or elapsed.microseconds),
            )
            row.update(
                customer_id=rental.reservation.customer_id,
                customer_name=customers[rental.reservation.customer_id].full_name,
                customer_phone=customers[rental.reservation.customer_id].phone,
                customer_email=customers[rental.reservation.customer_id].email,
                overdue_days=overdue_days,
                late_charge_amount=format(
                    to_money(
                        rental.reservation.daily_rate_snapshot
                        * Decimal("1.10")
                        * overdue_days
                    ),
                    ".2f",
                ),
            )
        return rows

    @staticmethod
    def _rental_rows(rentals) -> list[dict]:
        rental_list = list(rentals)
        vehicle_ids = {
            rental.reservation.vehicle_id for rental in rental_list
        }
        vehicles = Vehicle.objects.filter(pk__in=vehicle_ids).in_bulk()
        rows = []
        for rental in rental_list:
            reservation = rental.reservation
            vehicle = vehicles.get(reservation.vehicle_id)
            vehicle_label = (
                f"{vehicle.model} ({vehicle.plate})"
                if vehicle is not None
                else f"Veículo #{reservation.vehicle_id}"
            )
            rows.append(
                {
                    "rental_id": rental.pk,
                    "status": rental.status,
                    "vehicle_id": reservation.vehicle_id,
                    "vehicle_label": vehicle_label,
                    "starts_at": reservation.starts_at,
                    "expected_return_at": reservation.expected_return_at,
                    "picked_up_at": rental.picked_up_at,
                    "returned_at": rental.returned_at,
                    "late_day_count": rental.late_day_count,
                    "late_charge_amount": format(rental.late_charge_amount, ".2f"),
                    "damage_charge_amount": format(rental.damage_charge_amount, ".2f"),
                    "inter_branch_charge_amount": format(
                        rental.inter_branch_charge_amount,
                        ".2f",
                    ),
                    "quoted_total": format(reservation.quoted_total, ".2f"),
                }
            )
        return rows
