from accounts.domain.exceptions import AccessDeniedException
from accounts.domain.roles import EmployeeRole, role_for


class Employee:
    """Funcionário no domínio: identidade, filial e perfil, sem dependência do Django."""

    def __init__(
        self,
        *,
        employee_id: int | None,
        user_id: int | None,
        full_name: str,
        email: str,
        role: str,
        branch_id: int,
        is_active: bool = True,
    ) -> None:
        self._employee_id = employee_id
        self._user_id = user_id
        self._full_name = full_name
        self._email = email
        self._role = role_for(role)
        self._branch_id = branch_id
        self._is_active = is_active

    @property
    def employee_id(self) -> int | None:
        return self._employee_id

    @property
    def user_id(self) -> int | None:
        return self._user_id

    @property
    def full_name(self) -> str:
        return self._full_name

    @property
    def email(self) -> str:
        return self._email

    @property
    def role(self) -> EmployeeRole:
        return self._role

    @property
    def branch_id(self) -> int:
        return self._branch_id

    @property
    def is_active(self) -> bool:
        return self._is_active

    def ensure_can_log_in(self) -> None:
        if not self._is_active:
            raise AccessDeniedException('Funcionário inativo.')

    def can_operate_in_branch(self, branch_id: int) -> bool:
        return self._is_active and self._role.can_operate_in_branch(self._branch_id, branch_id)

    def branch_scope(self) -> int | None:
        return self._role.branch_scope(self._branch_id)

    def change_role(self, role: str) -> None:
        self._role = role_for(role)

    def transfer_to(self, branch_id: int) -> None:
        self._branch_id = branch_id

    def deactivate(self) -> None:
        self._is_active = False

    def activate(self) -> None:
        self._is_active = True
