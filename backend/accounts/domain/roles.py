from abc import ABC, abstractmethod
from enum import StrEnum

from accounts.domain.exceptions import InvalidRoleException


class Role(StrEnum):
    MANAGER = 'MANAGER'
    ATTENDANT = 'ATTENDANT'


class EmployeeRole(ABC):
    """Perfil de acesso. Cada subclasse decide o que o funcionário pode fazer."""

    code: Role
    label: str

    @abstractmethod
    def can_operate_in_branch(self, own_branch_id: int, target_branch_id: int) -> bool: ...

    @abstractmethod
    def branch_scope(self, own_branch_id: int) -> int | None:
        """Filial a que as consultas ficam restritas (None = todas)."""

    @abstractmethod
    def can_manage_employees(self) -> bool: ...

    @abstractmethod
    def can_view_billing_report(self) -> bool: ...


class ManagerRole(EmployeeRole):
    code = Role.MANAGER
    label = 'Gerente'

    def can_operate_in_branch(self, own_branch_id: int, target_branch_id: int) -> bool:
        return True

    def branch_scope(self, own_branch_id: int) -> int | None:
        return None

    def can_manage_employees(self) -> bool:
        return True

    def can_view_billing_report(self) -> bool:
        return True


class AttendantRole(EmployeeRole):
    code = Role.ATTENDANT
    label = 'Atendente'

    def can_operate_in_branch(self, own_branch_id: int, target_branch_id: int) -> bool:
        return own_branch_id == target_branch_id

    def branch_scope(self, own_branch_id: int) -> int | None:
        return own_branch_id

    def can_manage_employees(self) -> bool:
        return False

    def can_view_billing_report(self) -> bool:
        return False


_ROLES: dict[Role, EmployeeRole] = {
    Role.MANAGER: ManagerRole(),
    Role.ATTENDANT: AttendantRole(),
}


def role_for(code: str) -> EmployeeRole:
    try:
        return _ROLES[Role(code)]
    except ValueError as exc:
        raise InvalidRoleException() from exc
