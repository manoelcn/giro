from django.contrib import admin

from finance.models import Charge, Deposit, Fine, Payment


admin.site.register((Payment, Charge, Fine, Deposit))
