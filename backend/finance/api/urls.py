from django.urls import path

from finance.api.views import (
    BillingReportView,
    FineListView,
    FinePayView,
    PaymentListCreateView,
    RentalStatementView,
)

app_name = 'finance'

urlpatterns = [
    path('payments', PaymentListCreateView.as_view(), name='payment-list-create'),
    path('rentals/<int:rental_id>/statement', RentalStatementView.as_view(), name='statement'),
    path('fines', FineListView.as_view(), name='fine-list'),
    path('fines/<int:fine_id>/pay', FinePayView.as_view(), name='fine-pay'),
    path('reports/billing', BillingReportView.as_view(), name='billing-report'),
]
