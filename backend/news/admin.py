from django.contrib import admin

from .models import Comment, GroundReport, NewsArticle, Reporter, SpecialReport, TeamMember


class LegacyStoryAdmin(admin.ModelAdmin):
    """
    The old per-type story tables. The website no longer reads them (see
    cms.Content), so they can be looked at but not changed.
    """
    list_filter = ("status",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Reporter)
class ReporterAdmin(admin.ModelAdmin):
    list_display = ("name", "designation", "email", "location", "createdAt")
    search_fields = ("name", "slug", "designation", "email")
    list_filter = ("location__state",)
    ordering = ("name",)
    readonly_fields = ("id", "createdAt", "updatedAt")
    autocomplete_fields = ("user", "location")

@admin.register(TeamMember)
class TeamMemberAdmin(admin.ModelAdmin):
    list_display = ("name", "designation", "isActive", "displayOrder")
    list_filter = ("isActive",)
    search_fields = ("name", "designation")
    ordering = ("displayOrder", "name")
    readonly_fields = ("id", "createdAt", "updatedAt")

@admin.register(NewsArticle, GroundReport)
class LegacyHeadlineAdmin(LegacyStoryAdmin):
    list_display = ("headline", "status", "reporter", "publishedAt")
    search_fields = ("headline", "slug")


@admin.register(SpecialReport)
class LegacySpecialReportAdmin(LegacyStoryAdmin):
    list_display = ("title", "status", "location", "publishedAt")
    search_fields = ("title", "slug")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("name", "content", "status", "createdAt")
    list_filter = ("status",)
    search_fields = ("name", "message", "content__title")
    ordering = ("-createdAt",)
    readonly_fields = ("id", "createdAt")
    autocomplete_fields = ("content", "user")
    exclude = ("article",)
