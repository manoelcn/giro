from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from accounts.api.serializers import (
    EmployeeCreateSerializer,
    EmployeeFilterSerializer,
    EmployeeProfileSerializer,
    EmployeeSerializer,
    EmployeeUpdateSerializer,
)
from accounts.domain.exceptions import InvalidCredentialsException
from accounts.permissions import IsManager, request_actor
from accounts.services import AuthService, EmployeeService


class LoginView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except AuthenticationFailed as exc:
            raise InvalidCredentialsException() from exc


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        employee = AuthService().current_employee(request.user)
        return Response(EmployeeProfileSerializer(employee).data)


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
