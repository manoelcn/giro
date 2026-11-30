from decimal import Decimal

from django.db import models


class Payment(models.Model):
    """Recibo de dinheiro recebido (caução ou quitação de uma dívida)."""

    class Method(models.TextChoices):
        CASH = 'CASH', 'Dinheiro'
        CARD = 'CARD', 'Cartão'
        PIX = 'PIX', 'Pix'
        DEPOSIT = 'DEPOSIT', 'Abatido da caução'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        SETTLED = 'SETTLED', 'Settled'

    rental_id = models.PositiveBigIntegerField()
    customer_id = models.PositiveBigIntegerField(null=True, blank=True)
    branch_id = models.PositiveBigIntegerField(null=True, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(max_length=8, choices=Method.choices)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.SETTLED)
    is_deposit = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=['branch_id', 'created_at'], name='finance_pay_branch_idx')]

    def __str__(self):
        return f'{self.rental_id} - {self.amount} ({self.method})'


class Charge(models.Model):
    """Cobrança gerada pela locação (diárias, devolução em outra filial, cancelamento...)."""

    class ChargeType(models.TextChoices):
        RENTAL_BASE = 'RENTAL_BASE', 'Diárias'
        INTER_BRANCH_RETURN = 'INTER_BRANCH_RETURN', 'Devolução em outra filial'
        CANCELLATION = 'CANCELLATION', 'Cancelamento'
        DAMAGE_REPAIR = 'DAMAGE_REPAIR', 'Avaria coberta pela caução'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        PAID = 'PAID', 'Paid'

    rental_id = models.PositiveBigIntegerField()
    customer_id = models.PositiveBigIntegerField()
    branch_id = models.PositiveBigIntegerField(null=True, blank=True)
    charge_type = models.CharField(max_length=20, choices=ChargeType.choices)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f'{self.rental_id} - {self.charge_type} ({self.amount})'


class Fine(models.Model):
    class FineType(models.TextChoices):
        LATE = 'LATE', 'Atraso'
        DAMAGE = 'DAMAGE', 'Avaria'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        PAID = 'PAID', 'Paid'

    rental_id = models.PositiveBigIntegerField()
    customer_id = models.PositiveBigIntegerField()
    branch_id = models.PositiveBigIntegerField(null=True, blank=True)
    fine_type = models.CharField(max_length=8, choices=FineType.choices)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f'{self.rental_id} - {self.fine_type} ({self.amount})'


class Deposit(models.Model):
    """Caução de uma locação: quanto foi retido, abatido e devolvido."""

    rental_id = models.PositiveBigIntegerField(unique=True)
    customer_id = models.PositiveBigIntegerField(null=True, blank=True)
    branch_id = models.PositiveBigIntegerField(null=True, blank=True)
    amount_held = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    amount_applied = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    amount_released = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Caução da locação {self.rental_id}'
