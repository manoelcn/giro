from rest_framework import serializers


class EmployeeProfileSerializer(serializers.Serializer):
    """Serializa a entidade de domínio Employee (não um model)."""

    employee_id = serializers.IntegerField()
    user_id = serializers.IntegerField()
    full_name = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField(source='role.code')
    role_label = serializers.CharField(source='role.label')
    branch_id = serializers.IntegerField()
