from django.db import transaction
from datetime import datetime

from fleet.models import Vehicle
from rentals.domain.exceptions import VehicleUnavailableException
from rentals.repositories.reservation_repository import ReservationRepository
from rentals.services.ports import RentalTerms


class VehicleService:
    def get_rental_terms(self, vehicle_id: int) -> RentalTerms:
        try:
            vehicle = Vehicle.objects.get(pk=vehicle_id)
        except Vehicle.DoesNotExist as exc:
            raise VehicleUnavailableException() from exc
        terms = vehicle.get_rental_terms()
        return RentalTerms(
            daily_rate=terms.daily_rate,
            minimum_deposit=terms.minimum_deposit,
            operational=terms.status != Vehicle.Status.MAINTENANCE,
            required_license_category=terms.required_license_category,
            minimum_age=terms.minimum_age,
        )

    def lock_for_update(self, vehicle_id: int) -> None:
        try:
            Vehicle.objects.select_for_update().get(pk=vehicle_id)
        except Vehicle.DoesNotExist as exc:
            raise VehicleUnavailableException() from exc

    def mark_reserved(self, vehicle_id: int) -> None:
        Vehicle.objects.get(pk=vehicle_id).mark_reserved()

    def mark_rented(self, vehicle_id: int) -> None:
        with transaction.atomic():
            try:
                vehicle = Vehicle.objects.select_for_update().get(pk=vehicle_id)
            except Vehicle.DoesNotExist as exc:
                raise VehicleUnavailableException() from exc
            vehicle.mark_rented()

    def release(self, vehicle_id: int) -> None:
        with transaction.atomic():
            try:
                vehicle = Vehicle.objects.select_for_update().get(pk=vehicle_id)
            except Vehicle.DoesNotExist as exc:
                raise VehicleUnavailableException() from exc
            vehicle.release()

    def release_rental(self, vehicle_id: int) -> None:
        with transaction.atomic():
            try:
                vehicle = Vehicle.objects.select_for_update().get(pk=vehicle_id)
            except Vehicle.DoesNotExist as exc:
                raise VehicleUnavailableException() from exc
            if vehicle.maintenances.filter(completed_at__isnull=True).exists():
                vehicle.status = Vehicle.Status.MAINTENANCE
                vehicle.save(update_fields=("status",))
                return
            vehicle.status = Vehicle.Status.AVAILABLE
            vehicle.save(update_fields=("status",))

    def available_equivalents(
        self,
        vehicle_id: int,
        starts_at: datetime,
        expected_return_at: datetime,
    ) -> list[int]:
        vehicle = Vehicle.objects.filter(pk=vehicle_id).first()
        if vehicle is None:
            raise VehicleUnavailableException()
        busy_ids = ReservationRepository().busy_vehicle_ids(
            starts_at,
            expected_return_at,
        )
        return [
            candidate.pk
            for candidate in Vehicle.objects.filter(
                status__in=(Vehicle.Status.AVAILABLE, Vehicle.Status.RESERVED),
            )
            .exclude(pk=vehicle_id)
            .exclude(pk__in=busy_ids)
            .order_by('pk')
            if candidate.vehicle_type == vehicle.vehicle_type
        ]
