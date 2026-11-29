from accounts.domain.employee import Employee
from accounts.domain.exceptions import AccessDeniedException
from accounts.repositories.employee_repository import EmployeeRepository


class AuthService:
    def __init__(self, repository: EmployeeRepository | None = None) -> None:
        self.repository = repository or EmployeeRepository()

    def current_employee(self, user) -> Employee:
        if user is None or not user.is_authenticated:
            raise AccessDeniedException('Autenticação necessária.')
        employee = self.repository.get_by_user_id(user.pk)
        if employee is None:
            raise AccessDeniedException()
        employee.ensure_can_log_in()
        return employee
