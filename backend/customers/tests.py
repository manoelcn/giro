from datetime import date, datetime
from datetime import timezone as dt_timezone
from decimal import Decimal

from core.api.exception_handler import giro_exception_handler
from core.domain.exceptions import GiroException
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from customers.exceptions import (
    CustomerNotFoundException,
    ExpiredLicenseException,
    IncompatibleLicenseCategoryException,
    InsuranceNotFoundException,
    MinimumAgeException,
)
from customers.models import (
    BasicInsurance,
    Customer,
    DriverLicense,
    FullInsurance,
    Insurance,
)
from customers.services import CustomerService, InsuranceService, QuoteService


class CustomerServicesTests(TestCase):
    def setUp(self):
        self.customer = Customer.objects.create(
            full_name="Ana Silva",
            national_id="11111111111",
            email="ana@example.test",
            phone="11990000000",
            birth_date=date(1990, 5, 10),
        )
        self.insurance = BasicInsurance.objects.create(
            name="Básico",
            daily_cost=Decimal("25.00"),
            deductible=Decimal("3000.00"),
            coverage_limit=Decimal("5000.00"),
        )

    def test_quote_includes_selected_insurance_daily_cost(self):
        total = QuoteService().calculate(
            Decimal("120.00"),
            self.insurance.pk,
            self.customer.pk,
            3,
        )

        self.assertEqual(total, Decimal("435.00"))

    def test_completed_rental_increments_customer_counter(self):
        CustomerService().register_completed_rental(self.customer.pk)
        self.customer.refresh_from_db()

        self.assertEqual(self.customer.completed_rentals, 1)

    def test_service_uses_the_rule_of_the_insurance_type(self):
        amount = InsuranceService().calculate_customer_damage_cost(
            self.insurance.pk,
            Decimal("4500.00"),
        )

        self.assertEqual(amount, Decimal("3600.00"))


class InsurancePolymorphismTests(TestCase):
    def setUp(self):
        self.basic = BasicInsurance.objects.create(
            name="Básico",
            daily_cost=Decimal("25.00"),
            deductible=Decimal("3000.00"),
            coverage_limit=Decimal("5000.00"),
        )
        self.full = FullInsurance.objects.create(
            name="Completo",
            daily_cost=Decimal("45.00"),
            deductible=Decimal("1000.00"),
            coverage_limit=Decimal("50000.00"),
            third_party_coverage=True,
            roadside_assistance=True,
        )

    def test_basic_passes_most_of_the_damage_to_the_customer(self):
        self.assertEqual(
            self.basic.calculate_customer_damage_cost(Decimal("4500.00")),
            Decimal("3600.00"),
        )

    def test_full_limits_the_customer_to_the_deductible(self):
        self.assertEqual(
            self.full.calculate_customer_damage_cost(Decimal("4500.00")),
            Decimal("1000.00"),
        )

    def test_full_charges_the_whole_damage_when_below_the_deductible(self):
        self.assertEqual(
            self.full.calculate_customer_damage_cost(Decimal("300.00")),
            Decimal("300.00"),
        )

    def test_same_call_gives_different_results_per_type(self):
        damage = Decimal("2000.00")
        results = {
            insurance.name: insurance.calculate_customer_damage_cost(damage)
            for insurance in (self.basic, self.full)
        }

        self.assertEqual(results["Básico"], Decimal("1600.00"))
        self.assertEqual(results["Completo"], Decimal("1000.00"))

    def test_get_real_returns_the_child_class_from_the_base_query(self):
        base_objects = Insurance.objects.order_by("name")

        real_types = [insurance.get_real().__class__ for insurance in base_objects]

        self.assertEqual(real_types, [BasicInsurance, FullInsurance])

    def test_base_class_does_not_define_the_damage_rule(self):
        base = Insurance.objects.create(name="Genérico")

        with self.assertRaises(NotImplementedError):
            base.calculate_customer_damage_cost(Decimal("100.00"))

    def test_basic_has_its_own_member_with_default_percentage(self):
        self.assertEqual(self.basic.customer_share_percent, Decimal("80.00"))

    def test_full_has_its_own_members(self):
        self.assertTrue(self.full.third_party_coverage)
        self.assertTrue(self.full.roadside_assistance)


class CustomerExceptionTests(SimpleTestCase):
    def test_all_inherit_from_giro_exception(self):
        for exception_class in (
            ExpiredLicenseException,
            IncompatibleLicenseCategoryException,
            MinimumAgeException,
        ):
            with self.subTest(exception=exception_class.__name__):
                self.assertTrue(issubclass(exception_class, GiroException))

    def test_each_one_has_its_own_code_and_status(self):
        expected = {
            ExpiredLicenseException: ("EXPIRED_LICENSE", 422),
            IncompatibleLicenseCategoryException: (
                "INCOMPATIBLE_LICENSE_CATEGORY",
                422,
            ),
            MinimumAgeException: ("MINIMUM_AGE", 422),
        }

        for exception_class, (code, status_code) in expected.items():
            with self.subTest(exception=exception_class.__name__):
                self.assertEqual(exception_class.code, code)
                self.assertEqual(exception_class.status_code, status_code)

    def test_default_message_is_in_portuguese(self):
        self.assertIn("CNH", ExpiredLicenseException().detail)
        self.assertIn("categoria", IncompatibleLicenseCategoryException().detail)
        self.assertIn("idade mínima", MinimumAgeException().detail)

    def test_custom_message_replaces_the_default(self):
        exception = MinimumAgeException("O condutor precisa ter 25 anos.")

        self.assertEqual(exception.detail, "O condutor precisa ter 25 anos.")

    def test_api_handler_turns_it_into_a_clear_4xx_response(self):
        response = giro_exception_handler(ExpiredLicenseException(), {})

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.data["code"], "EXPIRED_LICENSE")
        self.assertEqual(
            response.data["detail"], ExpiredLicenseException.default_detail
        )


class EligibilityTests(TestCase):
    """Regras 1 (CNH válida), 2 (categoria compatível) e 3 (idade mínima)."""

    START = date(2030, 6, 10)
    END = date(2030, 6, 15)

    def setUp(self):
        self.customer = Customer.objects.create(
            full_name="Ana Silva",
            national_id="11111111111",
            email="ana@example.test",
            phone="11990000000",
            birth_date=date(1990, 5, 10),
        )
        self.license = DriverLicense.objects.create(
            customer=self.customer,
            number="LIC-1",
            category="B",
            expires_on=date(2035, 1, 1),
        )
        self.service = CustomerService()

    def validate(self, category="B", minimum_age=21, start=None, end=None):
        return self.service.validate_eligibility(
            customer_id=self.customer.pk,
            required_category=category,
            minimum_age=minimum_age,
            start=start or self.START,
            end=end or self.END,
        )

    # Caso feliz
    def test_eligible_customer_passes(self):
        self.assertTrue(self.validate())

    # Regra 1: CNH válida durante todo o período
    def test_license_expiring_before_the_end_is_rejected(self):
        self.license.expires_on = date(2030, 6, 12)
        self.license.save()

        with self.assertRaises(ExpiredLicenseException):
            self.validate()

    def test_license_expiring_on_the_last_day_is_accepted(self):
        self.license.expires_on = self.END
        self.license.save()

        self.assertTrue(self.validate())

    def test_license_already_expired_at_pickup_is_rejected(self):
        self.license.expires_on = date(2030, 1, 1)
        self.license.save()

        with self.assertRaises(ExpiredLicenseException):
            self.validate()

    def test_expiry_message_mentions_the_end_date(self):
        self.license.expires_on = date(2030, 6, 12)
        self.license.save()

        with self.assertRaises(ExpiredLicenseException) as context:
            self.validate()

        self.assertIn("15/06/2030", context.exception.detail)

    # Regra 2: categoria compatível
    def test_category_b_cannot_drive_a_motorcycle(self):
        with self.assertRaises(IncompatibleLicenseCategoryException):
            self.validate(category="A")

    def test_category_b_cannot_drive_a_heavy_utility_vehicle(self):
        with self.assertRaises(IncompatibleLicenseCategoryException):
            self.validate(category="C")

    def test_category_ab_drives_cars_and_motorcycles(self):
        self.license.category = "AB"
        self.license.save()

        self.assertTrue(self.validate(category="A"))
        self.assertTrue(self.validate(category="B"))

    def test_category_c_also_allows_cars(self):
        self.license.category = "C"
        self.license.save()

        self.assertTrue(self.validate(category="C"))
        self.assertTrue(self.validate(category="B"))

    def test_customer_without_license_is_rejected(self):
        self.license.delete()

        with self.assertRaises(IncompatibleLicenseCategoryException) as context:
            self.validate()

        self.assertIn("não possui CNH", context.exception.detail)

    def test_valid_second_license_is_enough(self):
        self.license.expires_on = date(2030, 6, 12)
        self.license.save()
        DriverLicense.objects.create(
            customer=self.customer,
            number="LIC-2",
            category="B",
            expires_on=date(2035, 1, 1),
        )

        self.assertTrue(self.validate())

    def test_expired_license_of_another_category_does_not_count(self):
        DriverLicense.objects.create(
            customer=self.customer,
            number="LIC-2",
            category="A",
            expires_on=date(2020, 1, 1),
        )

        with self.assertRaises(IncompatibleLicenseCategoryException):
            self.validate(category="C")

    # Regra 3: idade mínima
    def test_customer_below_minimum_age_is_rejected(self):
        with self.assertRaises(MinimumAgeException):
            self.validate(minimum_age=41)

    def test_utility_vehicle_requires_25_years(self):
        young = Customer.objects.create(
            full_name="Bruno Souza",
            national_id="22222222222",
            email="bruno@example.test",
            phone="11990000001",
            birth_date=date(2007, 1, 1),
        )
        DriverLicense.objects.create(
            customer=young,
            number="LIC-Y",
            category="C",
            expires_on=date(2035, 1, 1),
        )

        with self.assertRaises(MinimumAgeException):
            self.service.validate_eligibility(young.pk, "C", 25, self.START, self.END)

    def test_age_is_counted_on_the_pickup_date(self):
        self.customer.birth_date = date(2009, 6, 10)  # faz 21 anos no dia da retirada
        self.customer.save()
        self.assertTrue(self.validate(minimum_age=21))

        self.customer.birth_date = date(2009, 6, 11)  # faz 21 anos um dia depois
        self.customer.save()
        with self.assertRaises(MinimumAgeException):
            self.validate(minimum_age=21)

    def test_age_message_shows_minimum_and_customer_age(self):
        with self.assertRaises(MinimumAgeException) as context:
            self.validate(minimum_age=41)

        self.assertIn("41", context.exception.detail)
        self.assertIn("40", context.exception.detail)

    # Datas com fuso horário (como o rentals envia)
    def test_accepts_timezone_aware_datetimes(self):
        start = datetime(2030, 6, 10, 9, 0, tzinfo=dt_timezone.utc)
        end = datetime(2030, 6, 15, 9, 0, tzinfo=dt_timezone.utc)

        self.assertTrue(self.validate(start=start, end=end))


class CustomerModelHelpersTests(SimpleTestCase):
    def test_age_on_before_and_after_birthday(self):
        customer = Customer(birth_date=date(2000, 6, 10))

        self.assertEqual(customer.age_on(date(2030, 6, 9)), 29)
        self.assertEqual(customer.age_on(date(2030, 6, 10)), 30)

    def test_license_allows_only_its_categories(self):
        license_ = DriverLicense(category="AB", expires_on=date(2035, 1, 1))

        self.assertTrue(license_.allows("A"))
        self.assertTrue(license_.allows("B"))
        self.assertFalse(license_.allows("C"))


class QuoteDiscountTests(TestCase):
    """Regra 8: 10% para 7+ dias e 5% de fidelidade para 5+ locações."""

    def setUp(self):
        self.customer = Customer.objects.create(
            full_name="Ana Silva",
            national_id="11111111111",
            email="ana@example.test",
            phone="11990000000",
            birth_date=date(1990, 5, 10),
        )
        self.insurance = BasicInsurance.objects.create(
            name="Básico",
            daily_cost=Decimal("25.00"),
            deductible=Decimal("3000.00"),
            coverage_limit=Decimal("5000.00"),
        )
        self.service = QuoteService()

    def simulate(self, days, insurance=True, daily_rate="120.00"):
        return self.service.simulate(
            Decimal(daily_rate),
            self.insurance.pk if insurance else None,
            self.customer.pk,
            days,
        )

    def make_loyal(self, rentals=5):
        self.customer.completed_rentals = rentals
        self.customer.save()

    def test_short_rental_of_new_customer_has_no_discount(self):
        quote = self.simulate(3)

        self.assertEqual(quote.subtotal, Decimal("435.00"))
        self.assertEqual(quote.discount_percent, Decimal("0.00"))
        self.assertEqual(quote.discount_amount, Decimal("0.00"))
        self.assertEqual(quote.total, Decimal("435.00"))

    def test_six_days_still_has_no_duration_discount(self):
        self.assertEqual(self.simulate(6).duration_discount_percent, Decimal("0.00"))

    def test_seven_days_gets_ten_percent(self):
        quote = self.simulate(7)

        self.assertEqual(quote.subtotal, Decimal("1015.00"))
        self.assertEqual(quote.duration_discount_percent, Decimal("10.00"))
        self.assertEqual(quote.discount_amount, Decimal("101.50"))
        self.assertEqual(quote.total, Decimal("913.50"))

    def test_four_completed_rentals_do_not_earn_loyalty(self):
        self.make_loyal(4)

        self.assertEqual(self.simulate(3).loyalty_discount_percent, Decimal("0.00"))

    def test_five_completed_rentals_earn_five_percent(self):
        self.make_loyal(5)
        quote = self.simulate(3)

        self.assertEqual(quote.loyalty_discount_percent, Decimal("5.00"))
        self.assertEqual(quote.discount_amount, Decimal("21.75"))
        self.assertEqual(quote.total, Decimal("413.25"))

    def test_both_discounts_add_up(self):
        self.make_loyal(5)
        quote = self.simulate(7)

        self.assertEqual(quote.discount_percent, Decimal("15.00"))
        self.assertEqual(quote.discount_amount, Decimal("152.25"))
        self.assertEqual(quote.total, Decimal("862.75"))

    def test_loyalty_is_earned_through_register_completed_rental(self):
        for _ in range(5):
            CustomerService().register_completed_rental(self.customer.pk)

        self.assertEqual(self.simulate(3).loyalty_discount_percent, Decimal("5.00"))

    def test_quote_without_insurance(self):
        quote = self.simulate(3, insurance=False)

        self.assertEqual(quote.insurance_daily_cost, Decimal("0.00"))
        self.assertEqual(quote.total, Decimal("360.00"))

    def test_total_is_rounded_to_cents(self):
        quote = self.simulate(7, insurance=False, daily_rate="33.33")

        self.assertEqual(quote.subtotal, Decimal("233.31"))
        self.assertEqual(quote.discount_amount, Decimal("23.33"))
        self.assertEqual(quote.total, Decimal("209.98"))

    def test_calculate_returns_the_discounted_total(self):
        self.assertEqual(
            self.service.calculate(
                Decimal("120.00"), self.insurance.pk, self.customer.pk, 7
            ),
            Decimal("913.50"),
        )

    def test_rejects_less_than_one_day(self):
        with self.assertRaises(ValueError):
            self.simulate(0)

    def test_unknown_customer_raises_not_found(self):
        with self.assertRaises(CustomerNotFoundException):
            self.service.simulate(Decimal("120.00"), None, 9999, 3)

    def test_unknown_insurance_raises_not_found(self):
        with self.assertRaises(InsuranceNotFoundException):
            self.service.simulate(Decimal("120.00"), 9999, self.customer.pk, 3)


@override_settings(GIRO_AUTH_BYPASS=True, DEBUG=True)
class QuoteApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = Customer.objects.create(
            full_name="Ana Silva",
            national_id="11111111111",
            email="ana@example.test",
            phone="11990000000",
            birth_date=date(1990, 5, 10),
            completed_rentals=5,
        )
        self.insurance = BasicInsurance.objects.create(
            name="Básico",
            daily_cost=Decimal("25.00"),
            deductible=Decimal("3000.00"),
            coverage_limit=Decimal("5000.00"),
        )

    def post(self, **overrides):
        payload = {
            "customer_id": self.customer.pk,
            "daily_rate": "120.00",
            "days": 7,
            "insurance_id": self.insurance.pk,
        }
        payload.update(overrides)
        return self.client.post("/api/customers/quote", payload, format="json")

    def test_returns_the_detailed_quote(self):
        response = self.post()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["subtotal"], "1015.00")
        self.assertEqual(response.data["discount_percent"], "15.00")
        self.assertEqual(response.data["discount_amount"], "152.25")
        self.assertEqual(response.data["total"], "862.75")

    def test_insurance_is_optional(self):
        response = self.post(insurance_id=None)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["insurance_daily_cost"], "0.00")

    def test_invalid_days_return_validation_error(self):
        response = self.post(days=0)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["code"], "VALIDATION_ERROR")
        self.assertIn("days", response.data["fields"])

    def test_unknown_customer_returns_404(self):
        response = self.post(customer_id=9999)

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.data["detail"], "Cliente não encontrado.")
