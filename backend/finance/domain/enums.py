from enum import StrEnum


class PaymentMethod(StrEnum):
    CASH = 'CASH'
    CARD = 'CARD'
    PIX = 'PIX'
    DEPOSIT = 'DEPOSIT'


class DebtStatus(StrEnum):
    PENDING = 'PENDING'
    PAID = 'PAID'


class ChargeType(StrEnum):
    RENTAL_BASE = 'RENTAL_BASE'
    INTER_BRANCH_RETURN = 'INTER_BRANCH_RETURN'
    CANCELLATION = 'CANCELLATION'
    DAMAGE_REPAIR = 'DAMAGE_REPAIR'


class FineType(StrEnum):
    LATE = 'LATE'
    DAMAGE = 'DAMAGE'


CUSTOMER_PAYMENT_METHODS = frozenset({PaymentMethod.CASH, PaymentMethod.CARD, PaymentMethod.PIX})
