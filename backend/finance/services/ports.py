from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class RentalInfo:
    rental_id: int
    customer_id: int
    branch_id: int


class RentalDirectory(Protocol):
    def lookup(self, rental_id: int) -> RentalInfo | None: ...


class RentalsRentalDirectory:
    """Lê cliente e filial de retirada pelo repositório do módulo rentals (somente leitura)."""

    def lookup(self, rental_id: int) -> RentalInfo | None:
        from rentals.repositories.rental_repository import RentalRepository

        rental = RentalRepository().get(rental_id)
        if rental is None:
            return None
        return RentalInfo(
            rental_id=rental.pk,
            customer_id=rental.reservation.customer_id,
            branch_id=rental.reservation.pickup_branch_id,
        )
