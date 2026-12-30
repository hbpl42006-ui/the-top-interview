from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import Bookmark, Notification, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("email",)
    list_display = ("email", "name", "role", "is_staff", "is_active", "lockedUntil", "createdAt")
    list_filter = ("role", "is_staff", "is_active", "is_superuser")
    search_fields = ("email", "name")
    readonly_fields = ("id", "createdAt", "updatedAt")
    exclude = ("password",)
    fieldsets = (
        (None, {"fields": ("id", "email", "name", "image", "role")}),
        ("Access", {"fields": ("is_active", "is_staff", "is_superuser", "mustChangePassword", "failedLogins", "lockedUntil", "groups", "user_permissions")}),
        ("Dates", {"fields": ("createdAt", "updatedAt")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "name", "role", "password1", "password2", "is_staff", "is_active")}),
    )
    filter_horizontal = ("groups", "user_permissions")

    def save_model(self, request, obj, form, change):
        if not change:
            obj.mustChangePassword = True
        super().save_model(request, obj, form, change)

    def save_related(self, request, form, formsets, change):
        super().save_related(request, form, formsets, change)
        form.instance.sync_group()  # the form may have cleared it


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "read", "createdAt")
    list_filter = ("read",)
    search_fields = ("title", "body", "user__email")
    ordering = ("-createdAt",)
    readonly_fields = ("id", "createdAt")
    autocomplete_fields = ("user",)


@admin.register(Bookmark)
class BookmarkAdmin(admin.ModelAdmin):
    list_display = ("user", "article", "createdAt")
    search_fields = ("user__email", "article__headline", "article__slug")
    ordering = ("-createdAt",)
    readonly_fields = ("id", "createdAt")
    autocomplete_fields = ("user", "article")
