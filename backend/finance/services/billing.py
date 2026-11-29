from datetime import datetime

from finance.domain.billing import BillingCalculator, BillingReport
from finance.repositories.payment_repository import PaymentRepository


class BillingService:
    def __init__(
        self,
        *,
        payments: PaymentRepository | None = None,
        calculator: BillingCalculator | None = None,
    ) -> None:
        self.payments = payments or PaymentRepository()
        self.calculator = calculator or BillingCalculator()

    def report(self, *, branch_id: int | None, start: datetime, end: datetime) -> BillingReport:
        received = self.payments.received_between(start, end, branch_id=branch_id)
        return self.calculator.build(received, branch_id=branch_id, start=start, end=end)
