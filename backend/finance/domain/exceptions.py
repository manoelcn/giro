from core.domain.exceptions import GiroException


class DelinquentCustomerException(GiroException):
    code = 'DELINQUENT_CUSTOMER'
    status_code = 422
    default_detail = 'O cliente possui pagamento ou multa pendente e não pode locar.'


class InvalidAmountException(GiroException):
    code = 'INVALID_AMOUNT'
    status_code = 400
    default_detail = 'O valor deve ser maior que zero.'


class InvalidPaymentMethodException(GiroException):
    code = 'INVALID_PAYMENT_METHOD'
    status_code = 400
    default_detail = 'Forma de pagamento inválida.'


class DebtAlreadyPaidException(GiroException):
    code = 'ALREADY_PAID'
    status_code = 409
    default_detail = 'Esta cobrança já foi quitada.'


class OverpaymentException(GiroException):
    code = 'OVERPAYMENT'
    status_code = 422
    default_detail = 'O valor informado é maior que o saldo devedor.'


class NothingToSettleException(GiroException):
    code = 'NOTHING_TO_SETTLE'
    status_code = 409
    default_detail = 'Não há saldo pendente para esta locação.'


class FineNotFoundException(GiroException):
    code = 'NOT_FOUND'
    status_code = 404
    default_detail = 'Multa não encontrada.'


class InvalidPeriodException(GiroException):
    code = 'INVALID_PERIOD'
    status_code = 400
    default_detail = 'A data final deve ser posterior à data inicial.'
