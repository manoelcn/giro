from rest_framework import serializers

from customers.models import Customer, Insurance


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = (
            "id",
            "full_name",
            "national_id",
            "email",
            "phone",
            "birth_date",
            "status",
        )


class InsuranceSerializer(serializers.ModelSerializer):
    insurance_type = serializers.SerializerMethodField()

    class Meta:
        model = Insurance
        fields = (
            "id",
            "name",
            "daily_cost",
            "deductible",
            "coverage_limit",
            "insurance_type",
        )

    @staticmethod
    def get_insurance_type(obj):
        if hasattr(obj, "basicinsurance"):
            return "BASIC"
        if hasattr(obj, "fullinsurance"):
            return "FULL"
        return "INSURANCE"


class QuoteRequestSerializer(serializers.Serializer):
    customer_id = serializers.IntegerField(min_value=1)
    daily_rate = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    days = serializers.IntegerField(min_value=1, max_value=365)
    insurance_id = serializers.IntegerField(
        min_value=1, required=False, allow_null=True
    )


class QuoteBreakdownSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    daily_rate = serializers.DecimalField(max_digits=12, decimal_places=2)
    insurance_daily_cost = serializers.DecimalField(max_digits=12, decimal_places=2)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2)
    duration_discount_percent = serializers.DecimalField(max_digits=5, decimal_places=2)
    loyalty_discount_percent = serializers.DecimalField(max_digits=5, decimal_places=2)
    discount_percent = serializers.DecimalField(max_digits=5, decimal_places=2)
    discount_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    total = serializers.DecimalField(max_digits=12, decimal_places=2)
