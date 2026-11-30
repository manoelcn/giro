from django.urls import path

from customers.api.views import (
    CustomerBlockView,
    CustomerDetailView,
    CustomerHistoryView,
    CustomerListView,
    InsuranceDetailView,
    InsuranceListView,
    OverdueReportView,
    QuoteView,
)

app_name = "customers"

urlpatterns = [
    path("customers", CustomerListView.as_view(), name="customer-list"),
    path("customers/<int:customer_id>", CustomerDetailView.as_view(), name="customer-detail"),
    path(
        "customers/<int:customer_id>/rentals",
        CustomerHistoryView.as_view(),
        name="customer-history",
    ),
    path(
        "customers/<int:customer_id>/<str:action>",
        CustomerBlockView.as_view(),
        name="customer-block-action",
    ),
    path("insurances", InsuranceListView.as_view(), name="insurance-list"),
    path(
        "insurances/<int:insurance_id>",
        InsuranceDetailView.as_view(),
        name="insurance-detail",
    ),
    path("reports/overdue", OverdueReportView.as_view(), name="overdue-report"),
    path("quote", QuoteView.as_view(), name="quote"),
]
