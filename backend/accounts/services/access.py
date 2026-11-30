from django.conf import settings

from accounts.domain.exceptions import AccessDeniedException
from accounts.repositories.employee_repository import EmployeeRepository


class AccountAccess:
    def __init__(self, repository: EmployeeRepository | None = None) -> None:
        self.repository = repository or EmployeeRepository()

    def can_operate_in_branch(self, actor_id: int, branch_id: int) -> bool:
        if getattr(settings, 'GIRO_AUTH_BYPASS', False):
            return True
        employee = self.repository.get_by_user_id(actor_id)
        return employee is not None and employee.can_operate_in_branch(branch_id)

    def ensure_can_operate_in_branch(self, actor_id: int, branch_id: int) -> None:
        if not self.can_operate_in_branch(actor_id, branch_id):
            raise AccessDeniedException('Você não pode operar em outra filial.')
