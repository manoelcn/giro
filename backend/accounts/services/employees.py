from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction

from accounts.domain.employee import Employee
from accounts.domain.exceptions import DuplicateEmployeeException, EmployeeNotFoundException
from accounts.repositories.employee_repository import EmployeeRepository
from core.domain.exceptions import GiroException


class EmployeeService:
    def __init__(self, repository: EmployeeRepository | None = None) -> None:
        self.repository = repository or EmployeeRepository()

    def list(self, *, branch_id: int | None = None, include_inactive: bool = True) -> list[Employee]:
        filters = {}
        if branch_id is not None:
            filters['branch_id'] = branch_id
        if not include_inactive:
            filters['is_active'] = True
        return self.repository.list(**filters)

    def get(self, employee_id: int) -> Employee:
        employee = self.repository.get(employee_id)
        if employee is None:
            raise EmployeeNotFoundException()
        return employee

    def create(
        self,
        *,
        full_name: str,
        email: str,
        role: str,
        branch_id: int,
        username: str,
        password: str,
    ) -> Employee:
        user_model = get_user_model()
        if self.repository.email_in_use(email):
            raise DuplicateEmployeeException(fields={'email': 'E-mail já cadastrado.'})
        if user_model.objects.filter(username__iexact=username).exists():
            raise DuplicateEmployeeException(fields={'username': 'Usuário já existe.'})
        self._validate_password(password, username=username, email=email)

        with transaction.atomic():
            user = user_model.objects.create_user(
                username=username,
                email=email,
                password=password,
            )
            employee = Employee(
                employee_id=None,
                user_id=user.pk,
                full_name=full_name.strip(),
                email=email,
                role=role,
                branch_id=branch_id,
            )
            return self.repository.save(employee)

    def update(
        self,
        employee_id: int,
        *,
        actor: Employee | None = None,
        full_name: str | None = None,
        email: str | None = None,
        role: str | None = None,
        branch_id: int | None = None,
    ) -> Employee:
        employee = self.get(employee_id)
        if email is not None and email != employee.email:
            if self.repository.email_in_use(email, exclude_id=employee_id):
                raise DuplicateEmployeeException(fields={'email': 'E-mail já cadastrado.'})
        updated = Employee(
            employee_id=employee.employee_id,
            user_id=employee.user_id,
            full_name=employee.full_name,
            email=email if email is not None else employee.email,
            role=employee.role.code,
            branch_id=employee.branch_id,
            is_active=employee.is_active,
        )
        if full_name is not None:
            updated.rename(full_name)
        if role is not None:
            updated.change_role(role, by=actor)
        if branch_id is not None:
            updated.transfer_to(branch_id)
        return self.repository.save(updated)

    def deactivate(self, employee_id: int, *, actor: Employee | None = None) -> Employee:
        employee = self.get(employee_id)
        employee.deactivate(by=actor)
        with transaction.atomic():
            saved = self.repository.save(employee)
            if employee.user_id is not None:
                get_user_model().objects.filter(pk=employee.user_id).update(is_active=False)
        return saved

    @staticmethod
    def _validate_password(password: str, *, username: str, email: str) -> None:
        probe = get_user_model()(username=username, email=email)
        try:
            validate_password(password, user=probe)
        except ValidationError as exc:
            raise GiroException(
                'A senha não atende aos requisitos.',
                fields={'password': list(exc.messages)},
            ) from exc
