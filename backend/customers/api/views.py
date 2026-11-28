from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from customers.api.serializers import (
    CustomerSerializer,
    InsuranceSerializer,
    QuoteBreakdownSerializer,
    QuoteRequestSerializer,
)
from customers.models import Customer, Insurance
from customers.services import QuoteService


class CustomerListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        customers = Customer.objects.order_by("full_name")
        results = CustomerSerializer(customers, many=True).data
        return Response({"count": len(results), "next": None, "results": results})


class InsuranceListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        insurances = Insurance.objects.select_related(
            "basicinsurance",
            "fullinsurance",
        ).order_by("name")
        results = InsuranceSerializer(insurances, many=True).data
        return Response({"count": len(results), "next": None, "results": results})


class QuoteView(APIView):
    permission_classes = [AllowAny]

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
