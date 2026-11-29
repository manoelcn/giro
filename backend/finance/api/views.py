from datetime import timedelta

from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsEmployee, IsManager, request_actor
from finance.api.serializers import (
    BillingFilterSerializer,
    DebtSerializer,
    FineFilterSerializer,
    FinePaySerializer,
    PaymentCreateSerializer,
    PaymentFilterSerializer,
    PaymentSerializer,
)
from finance.services import BillingService, FinanceQuery, FineService, PaymentService
from finance.services.access import scoped_branch


def _envelope(results):
    return {'count': len(results), 'next': None, 'results': results}


class PaymentListCreateView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        filters = PaymentFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        data = dict(filters.validated_data)
        data['branch_id'] = scoped_branch(request_actor(request), data.get('branch_id'))
        payments = PaymentService().list(**data)
        return Response(_envelope(PaymentSerializer(payments, many=True).data))

    def post(self, request):
        serializer = PaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = PaymentService().register_payment(
            **serializer.validated_data,
            actor=request_actor(request),
        )
        return Response(PaymentSerializer(payment).data, status=201)


class RentalStatementView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request, rental_id: int):
        statement = FinanceQuery().statement(rental_id, actor=request_actor(request))
        return Response(
            {
                'rental_id': statement.rental_id,
                'balance_due': format(statement.balance_due, '.2f'),
                'deposit_held': format(statement.deposit_held, '.2f'),
                'deposit_available': format(statement.deposit_available, '.2f'),
                'debts': DebtSerializer(statement.debts, many=True).data,
            }
        )


class FineListView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        filters = FineFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        data = dict(filters.validated_data)
        data['branch_id'] = scoped_branch(request_actor(request), data.get('branch_id'))
        fines = FineService().list(**data)
        return Response(_envelope(DebtSerializer(fines, many=True).data))


class FinePayView(APIView):
    permission_classes = [IsEmployee]

    def post(self, request, fine_id: int):
        serializer = FinePaySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = FineService().pay(
            fine_id,
            serializer.validated_data['method'],
            actor=request_actor(request),
        )
        return Response(PaymentSerializer(payment).data, status=201)


class BillingReportView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        filters = BillingFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        report = BillingService().report(**filters.validated_data)
        return Response(
            {
                'branch_id': report.branch_id,
                'start': report.start.date(),
                'end': (report.end - timedelta(days=1)).date(),
                'revenue_total': format(report.revenue_total, '.2f'),
                'revenue_by_method': {
                    method: format(amount, '.2f')
                    for method, amount in report.revenue_by_method.items()
                },
                'payment_count': report.payment_count,
                'deposits_held_total': format(report.deposits_held_total, '.2f'),
                'currency': 'BRL',
            }
        )
