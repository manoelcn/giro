from finance.services.ports import RentalInfo


class FakeRentalDirectory:
    def __init__(self) -> None:
        self.rentals: dict[int, RentalInfo] = {}

    def add(self, rental_id: int, *, customer_id: int, branch_id: int) -> None:
        self.rentals[rental_id] = RentalInfo(rental_id, customer_id, branch_id)

    def lookup(self, rental_id: int) -> RentalInfo | None:
        return self.rentals.get(rental_id)
