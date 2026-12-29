from django.contrib import admin

from .models import AuditLog, Content


class ReadOnlyAdmin(admin.ModelAdmin):
    """
    For support staff only. Stories are edited at thetopinterview.com/admin,
    where the publish checks, roles and audit log apply.
    """
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Content)
class ContentAdmin(ReadOnlyAdmin):
    list_display = ('title', 'type', 'status', 'reporter', 'publishedAt', 'updatedAt')
    list_filter = ('type', 'status')
    search_fields = ('title', 'titleHi', 'slug')
    ordering = ('-updatedAt',)


@admin.register(AuditLog)
class AuditLogAdmin(ReadOnlyAdmin):
    list_display = ('createdAt', 'userName', 'action', 'objectType', 'objectTitle')
    list_filter = ('action', 'objectType')
    search_fields = ('userName', 'objectTitle')
