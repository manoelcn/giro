from django.db import IntegrityError, transaction

from customers.exceptions import (
    CustomerHasRentalsException,
    CustomerNotFoundException,
    DuplicateCustomerException,
    DuplicateInsuranceException,
    InsuranceInUseException,
    InsuranceNotFoundException,
    InsuranceTypeChangeException,
)
from customers.models import BasicInsurance, Customer, DriverLicense, FullInsurance, Insurance


class CustomerManagementService:
    def create(self, **values) -> Customer:
        licenses = values.pop("licenses")
        values["national_id"] = "".join(
            character for character in values["national_id"] if character.isdigit()
        )
        try:
            with transaction.atomic():
                customer = Customer.objects.create(**values)
                self._replace_licenses(customer, licenses)
                return customer
        except IntegrityError as exc:
            raise DuplicateCustomerException() from exc

    def update(self, customer_id: int, **values) -> Customer:
        licenses = values.pop("licenses")
        values["national_id"] = "".join(
            character for character in values["national_id"] if character.isdigit()
        )
        try:
            with transaction.atomic():
                customer = Customer.objects.select_for_update().filter(
                    pk=customer_id
                ).first()
                if customer is None:
                    raise CustomerNotFoundException()
                for field, value in values.items():
                    setattr(customer, field, value)
                customer.save()
                self._replace_licenses(customer, licenses)
                return customer
        except IntegrityError as exc:
            raise DuplicateCustomerException() from exc

    @staticmethod
    def _replace_licenses(customer: Customer, licenses: list[dict]) -> None:
        customer.licenses.all().delete()
        DriverLicense.objects.bulk_create(
            [
                DriverLicense(customer=customer, **license_data)
                for license_data in licenses
            ]
        )

    @staticmethod
    def get(customer_id: int) -> Customer:
        customer = Customer.objects.filter(pk=customer_id).first()
        if customer is None:
            raise CustomerNotFoundException()
        return customer

    def set_blocked(self, customer_id: int, blocked: bool) -> Customer:
        customer = self.get(customer_id)
        customer.status = (
            Customer.Status.BLOCKED if blocked else Customer.Status.ACTIVE
        )
        customer.save(update_fields=("status",))
        return customer

    def delete(self, customer_id: int) -> None:
        from rentals.models import Reservation

        with transaction.atomic():
            customer = Customer.objects.select_for_update().filter(
                pk=customer_id
            ).first()
            if customer is None:
                raise CustomerNotFoundException()
            if Reservation.objects.filter(customer_id=customer_id).exists():
                raise CustomerHasRentalsException()
            if customer.user_id is not None:
                customer.user.delete()
            customer.delete()


class InsuranceManagementService:
    @staticmethod
    def list():
        return Insurance.objects.select_related(
            "basicinsurance",
            "fullinsurance",
        ).order_by("name")

    @staticmethod
    def get(insurance_id: int) -> Insurance:
        insurance = Insurance.objects.filter(pk=insurance_id).first()
        if insurance is None:
            raise InsuranceNotFoundException()
        return insurance

    def create(self, *, insurance_type: str, **values) -> Insurance:
        try:
            with transaction.atomic():
                if insurance_type == "BASIC":
                    return BasicInsurance.objects.create(**values)
                return FullInsurance.objects.create(**values)
        except IntegrityError as exc:
            raise DuplicateInsuranceException() from exc

    def update(self, insurance_id: int, *, insurance_type: str, **values) -> Insurance:
        try:
            with transaction.atomic():
                insurance = Insurance.objects.select_for_update().filter(
                    pk=insurance_id
                ).first()
                if insurance is None:
                    raise InsuranceNotFoundException()
                real_insurance = insurance.get_real()
                actual_type = (
                    "BASIC" if isinstance(real_insurance, BasicInsurance) else "FULL"
                )
                if insurance_type != actual_type:
                    raise InsuranceTypeChangeException()
                for field, value in values.items():
                    setattr(real_insurance, field, value)
                real_insurance.save()
                return real_insurance
        except IntegrityError as exc:
            raise DuplicateInsuranceException() from exc

    @staticmethod
    def delete(insurance_id: int) -> None:
        from rentals.persistence.models import Reservation

        with transaction.atomic():
            insurance = Insurance.objects.select_for_update().filter(
                pk=insurance_id
            ).first()
            if insurance is None:
                raise InsuranceNotFoundException()
            if Reservation.objects.filter(insurance_id=insurance_id).exists():
                raise InsuranceInUseException()
            insurance.delete()
