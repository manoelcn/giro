from datetime import UTC, datetime, timedelta
from decimal import Decimal

from django.test import TestCase

from customers.models import BasicInsurance, Customer, DriverLicense
from finance.models import Deposit, Fine
from fleet.models import Branch, Inspection, Vehicle
from rentals.domain.enums import RentalStatus
from rentals.domain.exceptions import PendingBalanceException
from rentals.services.factories import get_rental_service, get_reservation_service


class RealRentalFactoryTests(TestCase):
    def test_real_factory_runs_quote_pickup_damage_return_and_deposit_settlement(self):
        branch = Branch.objects.create(
            name="Real",
            address="Rua A",
            city="São Paulo",
            state="SP",
        )
        vehicle = Vehicle.objects.create(
            plate="REAL123",
            model="Hatch",
            year=2025,
            daily_rate=Decimal("120.00"),
            deposit_amount=Decimal("300.00"),
            required_license_category="B",
            minimum_driver_age=21,
            branch=branch,
        )
        customer = Customer.objects.create(
            full_name="Cliente Real",
            national_id="12345678901",
            email="real@example.test",
            phone="11990000000",
            birth_date=datetime(1990, 1, 1, tzinfo=UTC).date(),
        )
        DriverLicense.objects.create(
            customer=customer,
            number="REAL-CNH",
            category="B",
            expires_on=datetime(2035, 1, 1, tzinfo=UTC).date(),
        )
        insurance = BasicInsurance.objects.create(
            name="Real Básico",
            daily_cost=Decimal("25.00"),
            deductible=Decimal("300.00"),
            coverage_limit=Decimal("5000.00"),
            customer_share_percent=Decimal("80.00"),
        )
        starts_at = datetime(2030, 1, 1, 10, tzinfo=UTC)
        expected_return_at = starts_at + timedelta(days=3)
        inputs = {
            "customer_id": customer.pk,
            "vehicle_id": vehicle.pk,
            "starts_at": starts_at,
            "expected_return_at": expected_return_at,
            "pickup_branch_id": branch.pk,
            "return_branch_id": branch.pk,
            "insurance_id": insurance.pk,
        }

        reservation_service = get_reservation_service()
        quote = reservation_service.quote(**inputs)
        self.assertEqual(quote.quoted_total, Decimal("435.00"))
        reservation, rental = reservation_service.create(
            **inputs,
            accepted_total=quote.quoted_total,
        )

        exit_inspection = Inspection.register(rental.pk, "EXIT", 100)
        rental_service = get_rental_service()
        rental_service.payment_service.register_deposit(
            rental.pk,
            Decimal("500.00"),
            "CARD",
        )
        rental_service.pick_up(
            rental.pk,
            inspection_id=exit_inspection.pk,
            now=starts_at,
        )
        entry_inspection = Inspection.register(
            rental.pk,
            "ENTRY",
            120,
            damages=Decimal("150.00"),
            damage_description="Risco na lateral",
        )
        result = rental_service.return_vehicle(
            rental.pk,
            inspection_id=entry_inspection.pk,
            return_branch_id=branch.pk,
            now=expected_return_at,
        )

        self.assertEqual(result.damage_charge_amount, Decimal("120.00"))
        self.assertEqual(result.balance_due, Decimal("435.00"))
        self.assertFalse(Fine.objects.filter(rental_id=rental.pk).exists())
        with self.assertRaises(PendingBalanceException):
            rental_service.finalize(rental.pk)

        # A first attempt leaves the rental open; the remaining deposit settles it.
        rental_service.payment_service.register_deposit(
            rental.pk,
            Decimal("55.00"),
            "CARD",
        )
        finalized = rental_service.finalize(rental.pk)
        deposit = Deposit.objects.get(rental_id=rental.pk)
        vehicle.refresh_from_db()
        customer.refresh_from_db()

        self.assertEqual(finalized.status, RentalStatus.COMPLETED)
        self.assertEqual(deposit.amount_applied, Decimal("555.00"))
        self.assertEqual(deposit.amount_released, Decimal("0.00"))
        self.assertEqual(vehicle.status, Vehicle.Status.MAINTENANCE)
        self.assertEqual(customer.completed_rentals, 1)
