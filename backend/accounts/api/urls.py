from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from accounts.api.views import CustomerRegistrationView, LoginView, MeView

app_name = 'accounts'

urlpatterns = [
    path('login/', LoginView.as_view(), name='login'),
    path('refresh/', TokenRefreshView.as_view(), name='refresh'),
    path('me/', MeView.as_view(), name='me'),
    path('customer/register/', CustomerRegistrationView.as_view(), name='customer-register'),
]
