from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password

from accounts.domain.roles import Role
from customers.api.serializers import CustomerMutationSerializer
from django.contrib.auth import get_user_model

ROLE_CHOICES = [role.value for role in Role]


class EmployeeProfileSerializer(serializers.Serializer):
    """Serializa a entidade de domínio Employee (não um model)."""

    employee_id = serializers.IntegerField()
    user_id = serializers.IntegerField()
    full_name = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField(source='role.code')
    role_label = serializers.CharField(source='role.label')
    branch_id = serializers.IntegerField()


class CustomerProfileSerializer(serializers.Serializer):
    customer_id = serializers.IntegerField(source="pk")
    user_id = serializers.IntegerField(source="user.pk")
    full_name = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField(default="CUSTOMER")
    role_label = serializers.CharField(default="Cliente")


class CustomerRegistrationSerializer(CustomerMutationSerializer):
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        min_length=8,
    )

    def validate_password(self, value):
        data = self.initial_data
        user = get_user_model()(
            username=data.get("email", ""),
            email=data.get("email", ""),
            first_name=data.get("full_name", ""),
        )
        validate_password(value, user=user)
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if not attrs["licenses"]:
            raise serializers.ValidationError(
                {"licenses": "Cadastre pelo menos uma CNH."}
            )
        return attrs


class EmployeeSerializer(serializers.Serializer):
    id = serializers.IntegerField(source='employee_id')
    user_id = serializers.IntegerField(allow_null=True)
    full_name = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField(source='role.code')
    role_label = serializers.CharField(source='role.label')
    branch_id = serializers.IntegerField()
    is_active = serializers.BooleanField()


class EmployeeCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=ROLE_CHOICES)
    branch_id = serializers.IntegerField(min_value=1)
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class EmployeeUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(required=False)
    role = serializers.ChoiceField(choices=ROLE_CHOICES, required=False)
    branch_id = serializers.IntegerField(min_value=1, required=False)


class EmployeeFilterSerializer(serializers.Serializer):
    branch_id = serializers.IntegerField(min_value=1, required=False)
    include_inactive = serializers.BooleanField(required=False, default=True)
