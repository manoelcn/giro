from rest_framework import serializers

from customers.models import Customer, DriverLicense, Insurance


class DriverLicenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = DriverLicense
        fields = ("id", "number", "category", "expires_on")
        read_only_fields = ("id",)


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
            "completed_rentals",
        )

class CustomerDetailSerializer(CustomerSerializer):
    licenses = DriverLicenseSerializer(many=True, read_only=True)

    class Meta(CustomerSerializer.Meta):
        fields = CustomerSerializer.Meta.fields + ("licenses",)


class InsuranceSerializer(serializers.ModelSerializer):
    insurance_type = serializers.SerializerMethodField()
    customer_share_percent = serializers.SerializerMethodField()
    third_party_coverage = serializers.SerializerMethodField()
    roadside_assistance = serializers.SerializerMethodField()

    class Meta:
        model = Insurance
        fields = (
            "id",
            "name",
            "daily_cost",
            "deductible",
            "coverage_limit",
            "insurance_type",
            "customer_share_percent",
            "third_party_coverage",
            "roadside_assistance",
        )

    @staticmethod
    def get_insurance_type(obj):
        if hasattr(obj, "basicinsurance"):
            return "BASIC"
        if hasattr(obj, "fullinsurance"):
            return "FULL"
        return "INSURANCE"

    @staticmethod
    def get_customer_share_percent(obj):
        return getattr(getattr(obj, "basicinsurance", None), "customer_share_percent", None)

    @staticmethod
    def get_third_party_coverage(obj):
        return getattr(getattr(obj, "fullinsurance", None), "third_party_coverage", None)

    @staticmethod
    def get_roadside_assistance(obj):
        return getattr(getattr(obj, "fullinsurance", None), "roadside_assistance", None)


class LicenseInputSerializer(serializers.Serializer):
    number = serializers.CharField(max_length=20)
    category = serializers.ChoiceField(choices=DriverLicense.Category.choices)
    expires_on = serializers.DateField()


class CustomerMutationSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    national_id = serializers.CharField(max_length=14)
    email = serializers.EmailField(max_length=150)
    phone = serializers.CharField(max_length=20)
    birth_date = serializers.DateField()
    licenses = LicenseInputSerializer(many=True, allow_empty=True)

    def validate_national_id(self, value):
        normalized = "".join(character for character in value if character.isdigit())
        if len(normalized) != 11:
            raise serializers.ValidationError("Informe um CPF válido.")
        return normalized

    def validate(self, attrs):
        instance = self.context.get("instance")
        customer_id = instance.pk if instance is not None else None
        duplicate_id = Customer.objects.filter(
            national_id=attrs["national_id"]
        ).exclude(pk=customer_id).exists()
        if duplicate_id:
            raise serializers.ValidationError(
                {"national_id": "Já existe um cliente com este CPF."}
            )
        duplicate_email = Customer.objects.filter(
            email__iexact=attrs["email"]
        ).exclude(pk=customer_id).exists()
        if duplicate_email:
            raise serializers.ValidationError(
                {"email": "Já existe um cliente com este e-mail."}
            )
        license_numbers = [license_["number"] for license_ in attrs["licenses"]]
        if len(license_numbers) != len(set(license_numbers)):
            raise serializers.ValidationError(
                {"licenses": "O número da CNH não pode se repetir."}
            )
        return attrs


class InsuranceMutationSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    insurance_type = serializers.ChoiceField(choices=("BASIC", "FULL"))
    daily_cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    deductible = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    coverage_limit = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    customer_share_percent = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        min_value=0,
        max_value=100,
        required=False,
    )
    third_party_coverage = serializers.BooleanField(required=False)
    roadside_assistance = serializers.BooleanField(required=False)

    def validate(self, attrs):
        instance = self.context.get("instance")
        if instance is None:
            duplicate = Insurance.objects.filter(name__iexact=attrs["name"]).exists()
        else:
            duplicate = Insurance.objects.filter(name__iexact=attrs["name"]).exclude(
                pk=instance.pk
            ).exists()
        if duplicate:
            raise serializers.ValidationError({"name": "Já existe um seguro com este nome."})
        if attrs["insurance_type"] == "BASIC" and "customer_share_percent" not in attrs:
            raise serializers.ValidationError(
                {"customer_share_percent": "Informe o percentual pago pelo cliente."}
            )
        if attrs["insurance_type"] == "FULL" and not {
            "third_party_coverage",
            "roadside_assistance",
        }.issubset(attrs):
            raise serializers.ValidationError(
                {"insurance_type": "Informe as coberturas do seguro completo."}
            )
        return attrs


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
