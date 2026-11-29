from core.domain.exceptions import GiroException


class AccessDeniedException(GiroException):
    code = 'ACCESS_DENIED'
    status_code = 403
    default_detail = 'Usuário sem cadastro de funcionário ativo.'


class InvalidCredentialsException(GiroException):
    code = 'INVALID_CREDENTIALS'
    status_code = 401
    default_detail = 'Usuário ou senha inválidos.'


class EmployeeNotFoundException(GiroException):
    code = 'NOT_FOUND'
    status_code = 404
    default_detail = 'Funcionário não encontrado.'


class InvalidRoleException(GiroException):
    code = 'INVALID_ROLE'
    status_code = 400
    default_detail = 'Perfil de funcionário inválido.'


class SelfManagementException(GiroException):
    code = 'SELF_MANAGEMENT_FORBIDDEN'
    status_code = 409
    default_detail = 'Você não pode desativar nem rebaixar o próprio usuário.'


class DuplicateEmployeeException(GiroException):
    code = 'DUPLICATE_EMPLOYEE'
    status_code = 409
    default_detail = 'Já existe um funcionário com esse e-mail ou usuário.'
