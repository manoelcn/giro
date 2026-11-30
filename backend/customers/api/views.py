from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import (
    IsEmployee,
    IsEmployeeOrCustomer,
    customer_for,
    employee_for,
)
from customers.api.serializers import (
    CustomerDetailSerializer,
    CustomerMutationSerializer,
    CustomerSerializer,
    InsuranceMutationSerializer,
    InsuranceSerializer,
    QuoteBreakdownSerializer,
    QuoteRequestSerializer,
)
from customers.models import Customer
from customers.services import QuoteService
from customers.services.management import (
    CustomerManagementService,
    InsuranceManagementService,
)
from customers.services.reports import CustomerRentalReportService


class CustomerListView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        customers = Customer.objects.prefetch_related("licenses").order_by("full_name")
        search = request.query_params.get("search", "").strip()
        if search:
            customers = customers.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(national_id__icontains=search)
            )
        results = CustomerSerializer(customers, many=True).data
        return Response({"count": len(results), "next": None, "results": results})

    def post(self, request):
        serializer = CustomerMutationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = CustomerManagementService().create(**serializer.validated_data)
        return Response(CustomerDetailSerializer(customer).data, status=201)


class CustomerDetailView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request, customer_id: int):
        customer = get_object_or_404(
            Customer.objects.prefetch_related("licenses"),
            pk=customer_id,
        )
        return Response(CustomerDetailSerializer(customer).data)

    def put(self, request, customer_id: int):
        customer = CustomerManagementService().get(customer_id)
        serializer = CustomerMutationSerializer(
            data=request.data,
            context={"instance": customer},
        )
        serializer.is_valid(raise_exception=True)
        updated = CustomerManagementService().update(
            customer_id,
            **serializer.validated_data,
        )
        return Response(CustomerDetailSerializer(updated).data)

    def delete(self, request, customer_id: int):
        CustomerManagementService().delete(customer_id)
        return Response(status=204)


class CustomerBlockView(APIView):
    permission_classes = [IsEmployee]

    def post(self, request, customer_id: int, action: str):
        if action not in ("block", "unblock"):
            return Response(status=404)
        customer = CustomerManagementService().set_blocked(
            customer_id,
            blocked=action == "block",
        )
        return Response(CustomerDetailSerializer(customer).data)


class InsuranceListView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        insurances = InsuranceManagementService.list()
        results = InsuranceSerializer(insurances, many=True).data
        return Response({"count": len(results), "next": None, "results": results})

    def post(self, request):
        serializer = InsuranceMutationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = dict(serializer.validated_data)
        insurance_type = values.pop("insurance_type")
        insurance = InsuranceManagementService().create(
            insurance_type=insurance_type,
            **values,
        )
        return Response(InsuranceSerializer(insurance).data, status=201)


class InsuranceDetailView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request, insurance_id: int):
        insurance = InsuranceManagementService.get(insurance_id)
        return Response(InsuranceSerializer(insurance).data)

    def put(self, request, insurance_id: int):
        current = InsuranceManagementService.get(insurance_id)
        serializer = InsuranceMutationSerializer(
            data=request.data,
            context={"instance": current},
        )
        serializer.is_valid(raise_exception=True)
        values = dict(serializer.validated_data)
        insurance_type = values.pop("insurance_type")
        insurance = InsuranceManagementService().update(
            insurance_id,
            insurance_type=insurance_type,
            **values,
        )
        return Response(InsuranceSerializer(insurance).data)

    def delete(self, request, insurance_id: int):
        InsuranceManagementService.delete(insurance_id)
        return Response(status=204)


class CustomerHistoryView(APIView):
    permission_classes = [IsAuthenticated, IsEmployeeOrCustomer]

    def get(self, request, customer_id: int):
        customer = customer_for(request)
        if (
            customer is not None
            and customer.pk != customer_id
        ):
            raise PermissionDenied("Você só pode consultar seu próprio histórico.")
        if (
            customer is None
            and employee_for(request) is None
            and not getattr(settings, "GIRO_AUTH_BYPASS", False)
        ):
            raise PermissionDenied()

        profile, results = CustomerRentalReportService().history(customer_id)
        return Response(
            {
                "customer": {
                    "id": profile.pk,
                    "full_name": profile.full_name,
                    "completed_rentals": profile.completed_rentals,
                },
                "count": len(results),
                "next": None,
                "results": results,
            }
        )


class OverdueReportView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        results = CustomerRentalReportService().overdue()
        return Response({"count": len(results), "next": None, "results": results})


class QuoteView(APIView):
    permission_classes = [IsEmployee]

    def post(self, request):
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        breakdown = QuoteService().simulate(
            daily_rate=data["daily_rate"],
            insurance_id=data.get("insurance_id"),
            customer_id=data["customer_id"],
            days=data["days"],
        )
        return Response(QuoteBreakdownSerializer(breakdown).data)
