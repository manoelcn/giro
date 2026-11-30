from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from customers.models import BasicInsurance, Customer
from fleet.models import Branch, Vehicle
from rentals.domain.enums import RentalStatus, ReservationStatus
from rentals.models import Rental, Reservation


@override_settings(GIRO_AUTH_BYPASS=True)
class CustomerManagementApiTests(APITestCase):
    def setUp(self):
        user = User.objects.create_user(username="staff", password="test-password")
        self.client.force_authenticate(user=user)

    def test_customer_crud_includes_driver_licenses_and_blocking(self):
        response = self.client.post(
            "/api/customers/customers",
            {
                "full_name": "Ana Silva",
                "national_id": "111.111.111-11",
                "email": "ana@example.test",
                "phone": "11990000000",
                "birth_date": "1990-05-10",
                "licenses": [
                    {
                        "number": "CNH-ANA",
                        "category": "B",
                        "expires_on": "2035-01-01",
                    }
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        customer_id = response.data["id"]
        self.assertEqual(response.data["national_id"], "11111111111")
        self.assertEqual(response.data["licenses"][0]["number"], "CNH-ANA")

        detail = self.client.get(f"/api/customers/customers/{customer_id}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["licenses"][0]["category"], "B")

        response = self.client.put(
            f"/api/customers/customers/{customer_id}",
            {
                "full_name": "Ana Souza",
                "national_id": "11111111111",
                "email": "ana.souza@example.test",
                "phone": "11991112222",
                "birth_date": "1990-05-10",
                "licenses": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["full_name"], "Ana Souza")
        self.assertEqual(response.data["licenses"], [])

        blocked = self.client.post(
            f"/api/customers/customers/{customer_id}/block",
            {},
            format="json",
        )
        self.assertEqual(blocked.status_code, 200)
        self.assertEqual(blocked.data["status"], Customer.Status.BLOCKED)

        unblocked = self.client.post(
            f"/api/customers/customers/{customer_id}/unblock",
            {},
            format="json",
        )
        self.assertEqual(unblocked.status_code, 200)
        self.assertEqual(unblocked.data["status"], Customer.Status.ACTIVE)

        deleted = self.client.delete(f"/api/customers/customers/{customer_id}")
        self.assertEqual(deleted.status_code, 204)

    def test_customer_with_rentals_cannot_be_deleted(self):
        customer = Customer.objects.create(
            full_name="Bruno Costa",
            national_id="22222222222",
            email="bruno@example.test",
            phone="11990000001",
            birth_date=date(1990, 1, 1),
        )
        Reservation.objects.create(
            customer_id=customer.pk,
            vehicle_id=1,
            pickup_branch_id=1,
            return_branch_id=1,
            starts_at=datetime(2030, 1, 1, tzinfo=UTC),
            expected_return_at=datetime(2030, 1, 2, tzinfo=UTC),
            status=ReservationStatus.CANCELED,
            daily_rate_snapshot=Decimal("100.00"),
            quoted_total=Decimal("100.00"),
            first_day_amount_snapshot=Decimal("100.00"),
        )

        response = self.client.delete(f"/api/customers/customers/{customer.pk}")

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["code"], "CUSTOMER_HAS_RENTALS")

    def test_insurance_crud_serializes_subtype_fields(self):
        created = self.client.post(
            "/api/customers/insurances",
            {
                "name": "Básico",
                "insurance_type": "BASIC",
                "daily_cost": "25.00",
                "deductible": "3000.00",
                "coverage_limit": "5000.00",
                "customer_share_percent": "75.00",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        insurance_id = created.data["id"]
        self.assertEqual(created.data["customer_share_percent"], Decimal("75.00"))
        self.assertIsNone(created.data["third_party_coverage"])

        detail = self.client.get(f"/api/customers/insurances/{insurance_id}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["insurance_type"], "BASIC")

        updated = self.client.put(
            f"/api/customers/insurances/{insurance_id}",
            {
                "name": "Básico Plus",
                "insurance_type": "BASIC",
                "daily_cost": "30.00",
                "deductible": "3500.00",
                "coverage_limit": "6000.00",
                "customer_share_percent": "70.00",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["name"], "Básico Plus")
        self.assertEqual(updated.data["customer_share_percent"], Decimal("70.00"))

        self.assertEqual(
            self.client.delete(f"/api/customers/insurances/{insurance_id}").status_code,
            204,
        )

    def test_insurance_used_by_reservation_cannot_be_deleted(self):
        insurance = BasicInsurance.objects.create(name="Básico")
        Reservation.objects.create(
            customer_id=1,
            vehicle_id=1,
            pickup_branch_id=1,
            return_branch_id=1,
            insurance_id=insurance.pk,
            starts_at=datetime(2030, 1, 1, tzinfo=UTC),
            expected_return_at=datetime(2030, 1, 2, tzinfo=UTC),
            status=ReservationStatus.CANCELED,
            daily_rate_snapshot=Decimal("100.00"),
            quoted_total=Decimal("100.00"),
            first_day_amount_snapshot=Decimal("100.00"),
        )

        response = self.client.delete(f"/api/customers/insurances/{insurance.pk}")

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["code"], "INSURANCE_IN_USE")

    def test_history_and_overdue_report_return_frontend_contracts(self):
        customer = Customer.objects.create(
            full_name="Ana Silva",
            national_id="33333333333",
            email="ana.report@example.test",
            phone="11992223333",
            birth_date=date(1990, 5, 10),
        )
        branch = Branch.objects.create(
            name="Centro",
            address="Rua A",
            city="São Paulo",
            state="SP",
        )
        vehicle = Vehicle.objects.create(
            plate="ABC1234",
            model="Hatch",
            year=2025,
            branch=branch,
        )
        reservation = Reservation.objects.create(
            customer_id=customer.pk,
            vehicle_id=vehicle.pk,
            pickup_branch_id=branch.pk,
            return_branch_id=branch.pk,
            starts_at=timezone.now() - timedelta(days=3),
            expected_return_at=timezone.now() - timedelta(hours=2),
            status=ReservationStatus.FULFILLED,
            daily_rate_snapshot=Decimal("100.00"),
            quoted_total=Decimal("300.00"),
            first_day_amount_snapshot=Decimal("100.00"),
        )
        rental = Rental.objects.create(
            reservation=reservation,
            status=RentalStatus.OVERDUE,
            late_day_count=1,
            late_charge_amount=Decimal("110.00"),
        )

        history = self.client.get(
            f"/api/customers/customers/{customer.pk}/rentals"
        )
        report = self.client.get(
            "/api/customers/reports/overdue",
            HTTP_HOST="testserver",
        )

        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.data["customer"]["id"], customer.pk)
        self.assertEqual(history.data["results"][0]["rental_id"], rental.pk)
        self.assertEqual(history.data["results"][0]["vehicle_label"], "Hatch (ABC1234)")
        self.assertEqual(report.status_code, 200)
        self.assertEqual(report.data["results"][0]["customer_email"], customer.email)
        self.assertEqual(report.data["results"][0]["late_charge_amount"], "110.00")


class CustomerAccountApiTests(APITestCase):
    def test_customer_can_register_login_and_only_view_own_history(self):
        payload = {
            "full_name": "Carla Souza",
            "national_id": "44444444444",
            "email": "carla@example.test",
            "phone": "11993334444",
            "birth_date": "1992-03-01",
            "licenses": [
                {
                    "number": "CNH-CARLA",
                    "category": "B",
                    "expires_on": "2035-01-01",
                }
            ],
            "password": "Difficult-Password-123!",
        }
        response = self.client.post(
            "/api/auth/customer/register/",
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["profile"]["role"], "CUSTOMER")
        customer = Customer.objects.get(email=payload["email"])
        login = self.client.post(
            "/api/auth/login/",
            {
                "username": payload["email"],
                "password": payload["password"],
            },
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )
        profile = self.client.get("/api/auth/me/")
        own_history = self.client.get(
            f"/api/customers/customers/{customer.pk}/rentals"
        )

        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data["customer_id"], customer.pk)
        self.assertEqual(own_history.status_code, 200)
        self.assertEqual(own_history.data["customer"]["id"], customer.pk)

        other = Customer.objects.create(
            full_name="Outro Cliente",
            national_id="55555555555",
            email="other@example.test",
            phone="11990000000",
            birth_date=date(1991, 1, 1),
        )
        denied = self.client.get(
            f"/api/customers/customers/{other.pk}/rentals"
        )
        self.assertEqual(denied.status_code, 403)
