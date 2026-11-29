from datetime import datetime, time, timedelta

from django.utils import timezone
from rest_framework import serializers

from finance.domain.enums import CUSTOMER_PAYMENT_METHODS, DebtStatus
from finance.models import Payment

METHOD_CHOICES = sorted(method.value for method in CUSTOMER_PAYMENT_METHODS)


def _money(value) -> str:
    return format(value, '.2f')


class PaymentSerializer(serializers.ModelSerializer):
    amount = serializers.SerializerMethodField()
    method_label = serializers.CharField(source='get_method_display')

    class Meta:
        model = Payment
        fields = (
            'id',
            'rental_id',
            'customer_id',
            'branch_id',
            'amount',
            'method',
            'method_label',
            'is_deposit',
            'created_at',
        )

    def get_amount(self, payment) -> str:
        return _money(payment.amount)


class PaymentFilterSerializer(serializers.Serializer):
    rental_id = serializers.IntegerField(min_value=1, required=False)
    customer_id = serializers.IntegerField(min_value=1, required=False)
    branch_id = serializers.IntegerField(min_value=1, required=False)


class PaymentCreateSerializer(serializers.Serializer):
    rental_id = serializers.IntegerField(min_value=1)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    method = serializers.ChoiceField(choices=METHOD_CHOICES)
    is_deposit = serializers.BooleanField(default=False)


class DebtSerializer(serializers.Serializer):
    """Serializa entidades de domínio Debt (Charge ou Fine)."""

    id = serializers.IntegerField(source='debt_id')
    kind = serializers.CharField()
    type = serializers.SerializerMethodField()
    description = serializers.CharField()
    rental_id = serializers.IntegerField()
    customer_id = serializers.IntegerField()
    branch_id = serializers.IntegerField(allow_null=True)
    amount = serializers.SerializerMethodField()
    amount_paid = serializers.SerializerMethodField()
    outstanding = serializers.SerializerMethodField()
    status = serializers.CharField()
    created_at = serializers.DateTimeField()
    paid_at = serializers.DateTimeField(allow_null=True)

    def get_type(self, debt) -> str:
        return getattr(debt, 'fine_type', None) or debt.charge_type

    def get_amount(self, debt) -> str:
        return _money(debt.amount)

    def get_amount_paid(self, debt) -> str:
        return _money(debt.amount_paid)

    def get_outstanding(self, debt) -> str:
        return _money(debt.outstanding)


class FineFilterSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[s.value for s in DebtStatus], required=False)
    customer_id = serializers.IntegerField(min_value=1, required=False)
    rental_id = serializers.IntegerField(min_value=1, required=False)
    branch_id = serializers.IntegerField(min_value=1, required=False)


class FinePaySerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=METHOD_CHOICES)


class BillingFilterSerializer(serializers.Serializer):
    branch_id = serializers.IntegerField(min_value=1, required=False, default=None)
    start = serializers.DateField()
    end = serializers.DateField(help_text='Data final, inclusiva.')

    def validate(self, attrs):
        tz = timezone.get_current_timezone()
        attrs['start'] = datetime.combine(attrs['start'], time.min, tzinfo=tz)
        attrs['end'] = datetime.combine(attrs['end'], time.min, tzinfo=tz) + timedelta(days=1)
        return attrs
