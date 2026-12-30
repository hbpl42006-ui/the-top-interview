from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Q
from cms.public import search_stories
from accounts.security import record_success
from cms.throttles import LoginAddressThrottle, LoginThrottle
from media_content.views import due
from media_content.models import PodcastEpisode
from news.models import Reporter

class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        record_success(self.user)
        return data

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [LoginThrottle, LoginAddressThrottle]

class SearchView(APIView):
    permission_classes = []
    authentication_classes = []

    def get(self, request):
        query = request.query_params.get('q', '').strip()[:100]
        if not query:
            return Response([])
        results = search_stories(query)
        for row in due(PodcastEpisode.objects.all()).filter(Q(title__icontains=query) | Q(guestName__icontains=query))[:3]:
            results.append({'title': row.title, 'href': f'/podcast/{row.slug}', 'type': 'Podcast', 'meta': f'Ep. {row.episodeNumber}'})
        for row in Reporter.objects.filter(Q(name__icontains=query) | Q(designation__icontains=query))[:3]:
            results.append({'title': row.name, 'href': f'/reporter/{row.slug}', 'type': 'Reporter', 'meta': row.designation})
        return Response(results[:20])

urlpatterns = [
    path('api/search/', SearchView.as_view(), name='search'),
    path('admin/', admin.site.urls),
    
    # Auth endpoints
    path('api/auth/login/', LoginView.as_view(), name='token_obtain_pair'),
    path('api/auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # App APIs
    path('api/accounts/', include('accounts.urls')),
    path('api/core/', include('core.urls')),
    path('api/news/', include('news.urls')),
    path('api/media/', include('media_content.urls')),
    path('api/submissions/', include('submissions.urls')),
    path('api/marketing/', include('marketing.urls')),

    # Admin panel API: Super Admins only
    path('api/cms/', include('cms.urls')),
    # Staff panel API: every endpoint checks the signed-in person's role
    path('api/staff/', include('cms.staff_urls')),
]
