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
