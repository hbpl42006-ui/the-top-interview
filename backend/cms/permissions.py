"""
What each role may do. This is the single source of truth: every admin and staff
endpoint checks it on the server. src/lib/admin/roles.ts mirrors it only to hide menus.

The same views answer at two addresses: /api/cms/ for the admin panel, which only a
Super Admin may use, and /api/staff/ for the staff panel.
"""
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from accounts.models import UserRole

CONTENT_VIEW = 'content.view'          # see every story, including drafts
CONTENT_WRITE = 'content.write'        # create stories and edit own ones
CONTENT_PUBLISH = 'content.publish'    # edit, publish, archive and delete any story
PODCASTS = 'podcasts'
VIDEOS = 'videos'
MEDIA_VIEW = 'media.view'              # read-only podcasts
VIDEOS_VIEW = 'videos.view'            # read-only list of YouTube videos
LIBRARY = 'library'                    # see, download and upload photos
TAXONOMY = 'taxonomy'                  # categories, locations, reporters
MODERATION = 'moderation'              # comments, contact messages
SUBMISSIONS = 'submissions'            # work on reader submissions assigned to me, without contact details
SUBMISSIONS_ALL = 'submissions.all'    # see every submission and reject
SUBMISSIONS_VERIFY = 'submissions.verify'  # see contact details, mark as verified, start the article
SUBMISSIONS_SENIOR = 'submissions.senior'  # tick "Reviewed by senior editor"
SETTINGS = 'settings'                  # team, ads, newsletter, audit log
USERS = 'users'

EDITOR_CAPS = {
    CONTENT_VIEW, CONTENT_WRITE, CONTENT_PUBLISH, PODCASTS, VIDEOS, MEDIA_VIEW, VIDEOS_VIEW, LIBRARY, TAXONOMY,
    MODERATION, SUBMISSIONS, SUBMISSIONS_ALL, SUBMISSIONS_VERIFY,
}

ROLE_CAPS = {
    UserRole.SUPER_ADMIN: EDITOR_CAPS | {SETTINGS, USERS, SUBMISSIONS_SENIOR},
    UserRole.EDITOR: EDITOR_CAPS,
    UserRole.REPORTER: {CONTENT_WRITE, SUBMISSIONS, VIDEOS_VIEW, LIBRARY},
    UserRole.VIEWER: {CONTENT_VIEW, MEDIA_VIEW, VIDEOS_VIEW},
    # Older roles, kept so existing accounts go on working.
    # Admin is now an editor who may also tick "Reviewed by senior editor".
    UserRole.ADMIN: EDITOR_CAPS | {SUBMISSIONS_SENIOR},
    UserRole.VIDEO_EDITOR: {VIDEOS, MEDIA_VIEW, VIDEOS_VIEW, LIBRARY},
    UserRole.PODCAST_MANAGER: {PODCASTS, MEDIA_VIEW, VIDEOS_VIEW, LIBRARY},
    UserRole.MODERATOR: {MODERATION, SUBMISSIONS, SUBMISSIONS_ALL},
    # Reader accounts have no staff access.
    UserRole.USER: set(),
}


def has_cap(user, capability):
    return bool(user and user.is_authenticated and user.is_active and capability in ROLE_CAPS.get(user.role, set()))


def is_staff_member(user):
    return bool(user and user.is_authenticated and ROLE_CAPS.get(user.role))


class PanelPermission(BasePermission):
    """The checks every panel endpoint shares."""

    def has_permission(self, request, view):
        user = request.user
        if not is_staff_member(user):
            return False
        if user.mustChangePassword:
            raise PermissionDenied('Choose your own password first.')
        return user.role == UserRole.SUPER_ADMIN or not request.path.startswith('/api/cms/')


class IsStaffMember(PanelPermission):
    pass


class IsStaffAccount(BasePermission):
    """For the few things that must work before the first password change."""

    def has_permission(self, request, view):
        return is_staff_member(request.user)


def requires(write, read=None):
    """Permission class: `read` for GET, `write` for everything else."""
    class CapabilityPermission(PanelPermission):
        def has_permission(self, request, view):
            if not super().has_permission(request, view):
                return False
            if request.method in ('GET', 'HEAD', 'OPTIONS'):
                return has_cap(request.user, read or write) or has_cap(request.user, write)
            return has_cap(request.user, write)
    return CapabilityPermission


class ContentPermission(PanelPermission):
    """Reporters work on their own unpublished stories; editors on all of them; viewers only read."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return has_cap(request.user, CONTENT_VIEW) or has_cap(request.user, CONTENT_WRITE)
        return has_cap(request.user, CONTENT_WRITE)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if has_cap(user, CONTENT_PUBLISH):
            return True
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return has_cap(user, CONTENT_VIEW) or obj.is_owned_by(user)
        return has_cap(user, CONTENT_WRITE) and obj.is_owned_by(user) and obj.status in ('DRAFT', 'IN_REVIEW')
