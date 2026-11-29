from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from accounts.api.serializers import EmployeeProfileSerializer
from accounts.domain.exceptions import InvalidCredentialsException
from accounts.services import AuthService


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
