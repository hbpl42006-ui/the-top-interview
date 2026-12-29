from django.contrib import admin

from cms.admin import ReadOnlyAdmin

from .models import ContactSubmission, NewsSubmission, NewsletterSubscriber

@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ("email", "isActive", "subscribedAt")
    list_filter = ("isActive",)
    search_fields = ("email",)
    ordering = ("-subscribedAt",)
    readonly_fields = ("id", "subscribedAt")

@admin.register(NewsSubmission)
class NewsSubmissionAdmin(ReadOnlyAdmin):
    """The review happens at thetopinterview.com/admin/submissions, where roles, checks and the log apply."""
    list_display = ("ref", "location", "category", "status", "submittedAt")
    list_filter = ("status", "category")
    ordering = ("-submittedAt",)
    fields = ("id", "source", "location", "category", "description", "status", "rejectReason", "submittedAt")

@admin.register(ContactSubmission)
class ContactSubmissionAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "department", "status", "submittedAt")
    list_filter = ("department", "status")
    search_fields = ("name", "email", "department", "message")
    ordering = ("-submittedAt",)
    readonly_fields = ("id", "submittedAt")
