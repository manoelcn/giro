from decimal import Decimal

from fleet.models import Inspection
from rentals.services.ports import Inspection as RentalInspection


class InspectionService:
    def register(
        self,
        rental_id: int,
        inspection_type: str,
        km: int,
        damages: Decimal = Decimal('0.00'),
        damage_description: str = '',
    ) -> Inspection:
        return Inspection.register(
            rental_id=rental_id,
            inspection_type=inspection_type,
            km=km,
            damages=damages,
            damage_description=damage_description,
        )

    def get(self, rental_id: int, inspection_type: str) -> RentalInspection | None:
        inspection = Inspection.objects.filter(
            rental_id=rental_id,
            inspection_type=inspection_type,
        ).first()
        if inspection is None:
            return None
        return RentalInspection(
            inspection_id=inspection.pk,
            inspection_type=inspection.inspection_type,
            has_damage=inspection.has_damage,
            damages=inspection.damages,
        )
