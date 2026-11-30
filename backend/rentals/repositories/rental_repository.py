from django.db.models import QuerySet

from rentals.models import Rental


class RentalRepository:
    def get(self, rental_id: int, *, for_update: bool = False) -> Rental | None:
        queryset = Rental.objects.select_related('reservation').filter(pk=rental_id)
        if for_update:
            queryset = queryset.select_for_update()
        return queryset.first()

    def list(self) -> QuerySet[Rental]:
        return Rental.objects.select_related('reservation')
