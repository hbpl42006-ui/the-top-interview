from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, viewsets

from .models import Advertisement
from .serializers import AdvertisementSerializer


class AdvertisementViewSet(viewsets.ReadOnlyModelViewSet):
    """Ads that are running right now. They are managed through /api/cms/ads/."""
    serializer_class = AdvertisementSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    filterset_fields = ['placement']

    def get_queryset(self):
        now = timezone.now()
        return Advertisement.objects.filter(
            Q(startDate__isnull=True) | Q(startDate__lte=now), Q(endDate__isnull=True) | Q(endDate__gte=now), isActive=True,
        ).order_by('-createdAt')
