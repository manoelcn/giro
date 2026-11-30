from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from customers.exceptions import CustomerAccountAccessException, CustomerAccountException
from customers.models import Customer, DriverLicense


class CustomerAccountService:
    def register(self, **values) -> Customer:
        password = values.pop("password")
        licenses = values.pop("licenses")
        email = values["email"]
        values["national_id"] = "".join(
            character
            for character in values["national_id"]
            if character.isdigit()
        )
        user_model = get_user_model()
        try:
            with transaction.atomic():
                user = user_model.objects.create_user(
                    username=email,
                    email=email,
                    password=password,
                )
                customer = Customer.objects.create(user=user, **values)
                DriverLicense.objects.bulk_create(
                    [
                        DriverLicense(customer=customer, **license_data)
                        for license_data in licenses
                    ]
                )
                return customer
        except IntegrityError as exc:
            raise CustomerAccountException() from exc

    @staticmethod
    def current_customer(user) -> Customer:
        if user is None or not user.is_authenticated or not user.is_active:
            raise CustomerAccountAccessException()
        customer = Customer.objects.filter(
            user_id=user.pk,
            status=Customer.Status.ACTIVE,
        ).first()
        if customer is None:
            raise CustomerAccountAccessException()
        return customer
