from django.conf import settings

from customers.services import CustomerService, InsuranceService
from finance.services.finance import FinanceQuery, PaymentService
from finance.services.fines import FineService
from fleet.services.inspections import InspectionService
from fleet.services.vehicles import VehicleService
from rentals.services.adapters import RentalQuoteAdapter
from rentals.services.rental_service import RentalService
from rentals.services.reservation_service import ReservationService


def get_reservation_service() -> ReservationService:
    vehicle_service = VehicleService()
    return ReservationService(
        vehicle_service=vehicle_service,
        quote_service=RentalQuoteAdapter(vehicle_service=vehicle_service),
        payment_service=PaymentService(),
    )


def get_rental_service() -> RentalService:
    return RentalService(
        vehicle_service=VehicleService(),
        inspection_service=InspectionService(),
        customer_service=CustomerService(),
        payment_service=PaymentService(),
        fine_service=FineService(),
        finance_query=FinanceQuery(),
        insurance_service=InsuranceService(),
        inter_branch_fee=settings.RENTALS_INTER_BRANCH_FEE,
    )
