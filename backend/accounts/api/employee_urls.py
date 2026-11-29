from django.urls import path

from accounts.api.views import EmployeeDetailView, EmployeeListCreateView

app_name = 'employees'

urlpatterns = [
    path('employees', EmployeeListCreateView.as_view(), name='employee-list-create'),
    path('employees/<int:employee_id>', EmployeeDetailView.as_view(), name='employee-detail'),
]
