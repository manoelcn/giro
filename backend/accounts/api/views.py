from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from accounts.api.serializers import (
    EmployeeCreateSerializer,
    EmployeeFilterSerializer,
    EmployeeProfileSerializer,
    EmployeeSerializer,
    EmployeeUpdateSerializer,
    CustomerProfileSerializer,
    CustomerRegistrationSerializer,
)
from accounts.domain.exceptions import AccessDeniedException, InvalidCredentialsException
from accounts.permissions import IsManager, request_actor
from accounts.services import AuthService, EmployeeService
from customers.services.accounts import CustomerAccountService


class LoginView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except AuthenticationFailed as exc:
            raise InvalidCredentialsException() from exc


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            employee = AuthService().current_employee(request.user)
        except AccessDeniedException:
            customer = CustomerAccountService().current_customer(request.user)
            return Response(CustomerProfileSerializer(customer).data)
        return Response(EmployeeProfileSerializer(employee).data)


class CustomerRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = CustomerAccountService().register(**serializer.validated_data)
        return Response(
            {
                "profile": CustomerProfileSerializer(customer).data,
            },
            status=201,
        )


class EmployeeListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        filters = EmployeeFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        employees = EmployeeService().list(**filters.validated_data)
        results = EmployeeSerializer(employees, many=True).data
        return Response({'count': len(results), 'next': None, 'results': results})

    def post(self, request):
        serializer = EmployeeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = EmployeeService().create(**serializer.validated_data)
        return Response(EmployeeSerializer(employee).data, status=201)


class EmployeeDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, employee_id: int):
        return Response(EmployeeSerializer(EmployeeService().get(employee_id)).data)

    def patch(self, request, employee_id: int):
        serializer = EmployeeUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = EmployeeService().update(
            employee_id,
            actor=request_actor(request),
            **serializer.validated_data,
        )
        return Response(EmployeeSerializer(employee).data)

    def delete(self, request, employee_id: int):
        employee = EmployeeService().deactivate(employee_id, actor=request_actor(request))
        return Response(EmployeeSerializer(employee).data)
