from django.db.models import QuerySet

from accounts.domain.employee import Employee
from accounts.models import Employee as EmployeeModel


class EmployeeRepository:
    def get(self, employee_id: int) -> Employee | None:
        model = EmployeeModel.objects.filter(pk=employee_id).first()
        return self._to_domain(model) if model else None

    def get_by_user_id(self, user_id: int) -> Employee | None:
        model = EmployeeModel.objects.filter(user_id=user_id).first()
        return self._to_domain(model) if model else None

    def list(self, **filters) -> list[Employee]:
        queryset: QuerySet[EmployeeModel] = EmployeeModel.objects.filter(**filters)
        return [self._to_domain(model) for model in queryset.order_by('full_name')]

    def email_in_use(self, email: str, *, exclude_id: int | None = None) -> bool:
        queryset = EmployeeModel.objects.filter(email__iexact=email)
        if exclude_id is not None:
            queryset = queryset.exclude(pk=exclude_id)
        return queryset.exists()

    def save(self, employee: Employee) -> Employee:
        values = {
            'user_id': employee.user_id,
            'full_name': employee.full_name,
            'email': employee.email,
            'role': employee.role.code.value,
            'branch_id': employee.branch_id,
            'is_active': employee.is_active,
        }
        if employee.employee_id is None:
            model = EmployeeModel.objects.create(**values)
        else:
            EmployeeModel.objects.filter(pk=employee.employee_id).update(**values)
            model = EmployeeModel.objects.get(pk=employee.employee_id)
        return self._to_domain(model)

    @staticmethod
    def _to_domain(model: EmployeeModel) -> Employee:
        return Employee(
            employee_id=model.pk,
            user_id=model.user_id,
            full_name=model.full_name,
            email=model.email,
            role=model.role,
            branch_id=model.branch_id,
            is_active=model.is_active,
        )
