from django.conf import settings
from rest_framework.permissions import BasePermission

from accounts.domain.employee import Employee
from accounts.domain.roles import Role
from accounts.repositories.employee_repository import EmployeeRepository


def auth_bypass_enabled() -> bool:
    return bool(getattr(settings, 'GIRO_AUTH_BYPASS', False))


def employee_for(request) -> Employee | None:
    """Funcionário ativo do usuário da requisição (com cache por requisição)."""
    if hasattr(request, '_giro_employee'):
        return request._giro_employee
    user = getattr(request, 'user', None)
    employee = None
    if user is not None and user.is_authenticated:
        candidate = EmployeeRepository().get_by_user_id(user.pk)
        if candidate is not None and candidate.is_active:
            employee = candidate
    request._giro_employee = employee
    return employee


def request_actor(request) -> Employee | None:
    """Funcionário que os services usam para checar filial; None com o bypass ligado."""
    if auth_bypass_enabled():
        return None
    return employee_for(request)


def _branch_of(obj) -> int | None:
    if isinstance(obj, dict):
        return obj.get('branch_id')
    return getattr(obj, 'branch_id', None)


class IsEmployee(BasePermission):
    """Qualquer funcionário ativo (gerente ou atendente)."""

    message = 'Usuário sem cadastro de funcionário ativo.'

    def has_permission(self, request, view):
        if auth_bypass_enabled():
            return True
        return employee_for(request) is not None


class _RolePermission(BasePermission):
    role: Role

    def has_permission(self, request, view):
        if auth_bypass_enabled():
            return True
        employee = employee_for(request)
        return employee is not None and employee.role.code == self.role


class IsManager(_RolePermission):
    role = Role.MANAGER
    message = 'Apenas gerentes podem realizar esta operação.'


class IsAttendant(_RolePermission):
    role = Role.ATTENDANT
    message = 'Apenas atendentes podem realizar esta operação.'


class IsSameBranch(BasePermission):
    """Atendente só opera na própria filial; gerente opera em qualquer uma (regra no domínio)."""

    message = 'Você não pode operar em outra filial.'

    def has_permission(self, request, view):
        if auth_bypass_enabled():
            return True
        return employee_for(request) is not None

    def has_object_permission(self, request, view, obj):
        if auth_bypass_enabled():
            return True
        employee = employee_for(request)
        branch_id = _branch_of(obj)
        return (
            employee is not None
            and branch_id is not None
            and employee.can_operate_in_branch(branch_id)
        )
