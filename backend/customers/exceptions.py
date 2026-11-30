from core.domain.exceptions import GiroException


class ExpiredLicenseException(GiroException):
    code = "EXPIRED_LICENSE"
    status_code = 422
    default_detail = "A CNH do cliente está vencida ou vence antes do fim da locação."


class IncompatibleLicenseCategoryException(GiroException):
    code = "INCOMPATIBLE_LICENSE_CATEGORY"
    status_code = 422
    default_detail = "A categoria da CNH do cliente não permite dirigir este veículo."


class MinimumAgeException(GiroException):
    code = "MINIMUM_AGE"
    status_code = 422
    default_detail = "O cliente não atinge a idade mínima exigida para este veículo."


class CustomerNotFoundException(GiroException):
    code = "NOT_FOUND"
    status_code = 404
    default_detail = "Cliente não encontrado."


class InsuranceNotFoundException(GiroException):
    code = "NOT_FOUND"
    status_code = 404
    default_detail = "Seguro não encontrado."


class DuplicateCustomerException(GiroException):
    code = "DUPLICATE_CUSTOMER"
    status_code = 409
    default_detail = "Já existe um cliente com estes dados."


class DuplicateInsuranceException(GiroException):
    code = "DUPLICATE_INSURANCE"
    status_code = 409
    default_detail = "Já existe um seguro com este nome."


class CustomerHasRentalsException(GiroException):
    code = "CUSTOMER_HAS_RENTALS"
    status_code = 409
    default_detail = "O cliente possui locações e não pode ser excluído; bloqueie o cadastro."


class InsuranceInUseException(GiroException):
    code = "INSURANCE_IN_USE"
    status_code = 409
    default_detail = "O seguro já foi usado em reservas e não pode ser excluído."


class InsuranceTypeChangeException(GiroException):
    code = "INSURANCE_TYPE_IMMUTABLE"
    status_code = 409
    default_detail = "Não é permitido alterar o tipo do seguro."


class CustomerAccountException(GiroException):
    code = "CUSTOMER_ACCOUNT_UNAVAILABLE"
    status_code = 400
    default_detail = "Não foi possível vincular uma conta a este cliente."


class CustomerAccountAccessException(GiroException):
    code = "ACCESS_DENIED"
    status_code = 403
    default_detail = "O usuário não possui um cadastro de cliente ativo."
