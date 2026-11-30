from datetime import datetime, timezone
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import Employee
from customers.models import Customer
from finance.models import Payment
from finance.services import FineService, PaymentService
from fleet.models import Branch, Vehicle
from rentals.domain.enums import RentalStatus, ReservationStatus
from rentals.models import Rental, Reservation
from rentals.repositories.reservation_repository import ReservationRepository

DEMO_PASSWORD = 'giro2026'

LOGINS = (
    ('marina', 'marina@example.test'),
    ('paulo', 'paulo@example.test'),
    ('rita', 'rita@example.test'),
)


class Command(BaseCommand):
    help = 'Executa o seed_base e cria logins de funcionários e dados financeiros de demonstração.'

    def handle(self, *args, **options):
        call_command('seed_base', stdout=self.stdout)
        with transaction.atomic():
            self._create_logins()
            self._create_finance_demo()
        self._print_summary()

    # ---------- logins ----------
    def _create_logins(self):
        user_model = get_user_model()
        for username, email in LOGINS:
            employee = Employee.objects.get(email=email)
            user, _ = user_model.objects.get_or_create(
                username=username,
                defaults={'email': email},
            )
            user.email = email
            user.is_active = True
            user.set_password(DEMO_PASSWORD)
            user.save()
            if employee.user_id != user.pk:
                employee.user_id = user.pk
                employee.save(update_fields=['user_id'])

        customer = Customer.objects.get(national_id='11111111111')
        user, _ = user_model.objects.get_or_create(
            username=customer.email,
            defaults={'email': customer.email},
        )
        user.email = customer.email
        user.is_active = True
        user.set_password(DEMO_PASSWORD)
        user.save()
        if customer.user_id != user.pk:
            customer.user_id = user.pk
            customer.save(update_fields=['user_id'])

        admin, created = user_model.objects.get_or_create(
            username='admin',
            defaults={'email': 'admin@example.test', 'is_staff': True, 'is_superuser': True},
        )
        if created:
            admin.set_password(DEMO_PASSWORD)
            admin.save()

    # ---------- finance ----------
    def _create_finance_demo(self):
        centro = Branch.objects.get(name='Centro')
        jardins = Branch.objects.get(name='Jardins')
        ana = Customer.objects.get(national_id='11111111111')
        bruno = Customer.objects.get(national_id='22222222222')

        paid_rental = self._past_rental(
            customer=ana,
            vehicle=Vehicle.objects.get(plate='ABC1D23'),
            branch=centro,
            starts_at=datetime(2026, 11, 10, 10, tzinfo=timezone.utc),
            returned_at=datetime(2026, 11, 13, 10, tzinfo=timezone.utc),
            total=Decimal('360.00'),
            status=RentalStatus.COMPLETED,
        )
        delinquent_rental = self._past_rental(
            customer=bruno,
            vehicle=Vehicle.objects.get(plate='ABC2D34'),
            branch=jardins,
            starts_at=datetime(2026, 11, 15, 10, tzinfo=timezone.utc),
            returned_at=datetime(2026, 11, 18, 10, tzinfo=timezone.utc),
            total=Decimal('240.00'),
            status=RentalStatus.RETURNED,
        )

        payments = PaymentService()
        fines = FineService()

        if not Payment.objects.filter(rental_id=paid_rental.pk).exists():
            payments.register_deposit(paid_rental.pk, Decimal('300.00'), 'CARD')
            payments.create_pending_charge(paid_rental.pk, ana.pk, 'RENTAL_BASE', Decimal('360.00'))
            payments.settle(paid_rental.pk, Decimal('360.00'), 'PIX')
            payments.close_deposit(paid_rental.pk, Decimal('0.00'))

        if not Payment.objects.filter(rental_id=delinquent_rental.pk).exists():
            payments.register_deposit(delinquent_rental.pk, Decimal('300.00'), 'CARD')
            payments.create_pending_charge(
                delinquent_rental.pk, bruno.pk, 'RENTAL_BASE', Decimal('240.00')
            )
            payments.settle(delinquent_rental.pk, Decimal('240.00'), 'CASH')
            fines.register_damage(delinquent_rental.pk, bruno.pk, Decimal('450.00'))
            fines.create(delinquent_rental.pk, bruno.pk, 'LATE', Decimal('132.00'))

    @staticmethod
    def _past_rental(*, customer, vehicle, branch, starts_at, returned_at, total, status) -> Rental:
        reservation = Reservation.objects.filter(
            customer_id=customer.pk,
            vehicle_id=vehicle.pk,
            starts_at=starts_at,
        ).first()
        if reservation is None:
            reservation = ReservationRepository().create(
                customer_id=customer.pk,
                vehicle_id=vehicle.pk,
                pickup_branch_id=branch.pk,
                return_branch_id=branch.pk,
                insurance_id=None,
                starts_at=starts_at,
                expected_return_at=returned_at,
                status=ReservationStatus.FULFILLED,
                daily_rate_snapshot=Decimal('120.00'),
                quoted_total=total,
                first_day_amount_snapshot=Decimal('120.00'),
            )
        rental, _ = Rental.objects.get_or_create(
            reservation=reservation,
            defaults={
                'status': status,
                'picked_up_at': starts_at,
                'returned_at': returned_at,
                'actual_return_branch_id': branch.pk,
                'deposit_required_snapshot': Decimal('300.00'),
                'finalized_at': returned_at if status == RentalStatus.COMPLETED else None,
            },
        )
        return rental

    def _print_summary(self):
        self.stdout.write(self.style.SUCCESS('Dados completos de demonstração criados/atualizados.'))
        self.stdout.write(f'Senha de todos os usuários: {DEMO_PASSWORD}')
        self.stdout.write('  marina  -> gerente (Centro)')
        self.stdout.write('  paulo   -> atendente (Centro)')
        self.stdout.write('  rita    -> atendente (Jardins)')
        self.stdout.write('  ana@example.test -> cliente (Ana Silva)')
        self.stdout.write('  admin   -> superusuário do Django, sem cadastro de funcionário')
        self.stdout.write('Cliente Bruno Costa ficou com multas pendentes (regras 4 e 12).')
