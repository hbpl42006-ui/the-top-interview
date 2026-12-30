from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.text import slugify
from rest_framework import serializers

from accounts.models import User, UserRole
from accounts.security import is_locked
from core.models import Category, City, State, Tag
from marketing.models import Advertisement
from media_content.models import PodcastEpisode, Video
from news.models import Comment, Reporter, TeamMember
from submissions.models import ContactSubmission, NewsletterSubscriber

from . import services
from .models import AuditLog, Content, ContentLocation, MediaAsset
from .text import clean_html, embed_url, make_slug, read_minutes

TEXT_KEYS = {
    'NEWS': {'subheadline', 'videoUrl', 'contentLabel', 'factCheck', 'quoteText', 'quoteAttribution', 'locationLabel'},
    'GROUND_REPORT': {'videoUrl', 'duration', 'mapQuery', 'locationLabel'},
    'INTERVIEW': {'guestName', 'guestDesignation', 'guestPhoto', 'videoUrl', 'duration', 'interviewCategory'},
    'SPECIAL_REPORT': {'seriesName', 'locationLabel'},
}
# Every type that shows its cover photo on the page.
for _type in ('NEWS', 'GROUND_REPORT', 'SPECIAL_REPORT'):
    TEXT_KEYS[_type] |= {'imageCaption', 'imageCredit'}
HERO_TIMES = ('heroFrom', 'heroUntil')
URL_KEYS = {'videoUrl', 'guestPhoto'}
CHOICES = {
    'contentLabel': {'NEWS', 'OPINION', 'SPONSORED'},
    'factCheck': {'', 'VERIFIED', 'UNDER_REVIEW', 'DISPUTED'},
}


def is_web_url(value):
    return value.startswith(('https://', 'http://'))


def clean_extra(story_type, value, current):
    """Checks the type-specific fields and keeps values (such as migrated ids) the form does not send."""
    if not isinstance(value, dict):
        raise serializers.ValidationError('Expected an object.')
    result = dict(current)
    for key in TEXT_KEYS[story_type] & value.keys():
        text = str(value[key] or '').strip()
        if len(text) > 2000:
            raise serializers.ValidationError(f'{key} is too long.')
        if key == 'videoUrl':
            text = embed_url(text)
        if key in URL_KEYS and text and not is_web_url(text):
            raise serializers.ValidationError('Links must start with https://')
        if key in CHOICES and text not in CHOICES[key]:
            raise serializers.ValidationError(f'Unknown value for {key}.')
        result[key] = text
    if story_type != 'INTERVIEW' and 'filePhoto' in value:
        result['filePhoto'] = value['filePhoto'] is True
    if story_type == 'NEWS':
        for key in HERO_TIMES:
            if key in value:
                time = parse_datetime(str(value[key] or ''))
                if value[key] and (not time or timezone.is_naive(time)):
                    raise serializers.ValidationError('Choose a valid date and time.')
                result[key] = time.isoformat() if time else ''
        if result.get('heroFrom') and result.get('heroUntil'):
            if parse_datetime(result['heroUntil']) <= parse_datetime(result['heroFrom']):
                raise serializers.ValidationError('The hero end time must be after its start time.')
    if story_type == 'NEWS' and 'keyPoints' in value:
        result['keyPoints'] = [str(p).strip()[:500] for p in (value['keyPoints'] or []) if str(p).strip()][:12]
    if story_type == 'SPECIAL_REPORT':
        for key, fields in (('chapters', ('title', 'body')), ('timeline', ('date', 'event'))):
            if key in value:
                rows = value[key] or []
                if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
                    raise serializers.ValidationError(f'{key} must be a list.')
                cleaned = [{f: str(row.get(f) or '').strip() for f in fields} for row in rows[:60]]
                result[key] = [row for row in cleaned if any(row.values())]
    return result


class ContentListSerializer(serializers.ModelSerializer):
    displayStatus = serializers.CharField(source='display_status', read_only=True)
    category = serializers.SerializerMethodField()
    reporter = serializers.SerializerMethodField()
    locations = serializers.SerializerMethodField()
    canEdit = serializers.SerializerMethodField()
    breakingUntil = serializers.DateTimeField(source='breaking_until', read_only=True)
    heroUntil = serializers.SerializerMethodField()

    class Meta:
        model = Content
        fields = (
            'id', 'type', 'slug', 'title', 'titleHi', 'image', 'imageAlt', 'status', 'displayStatus', 'publishedAt',
            'isBreaking', 'isFeatured', 'category', 'reporter', 'locations', 'views', 'createdAt', 'updatedAt',
            'deletedAt', 'canEdit', 'breakingUntil', 'heroUntil',
        )

    def to_representation(self, obj):
        # The switches show what readers see now, so they go off by themselves when the time is over.
        return {**super().to_representation(obj), 'isBreaking': obj.still_breaking, 'isFeatured': obj.still_hero}

    def get_heroUntil(self, obj):
        return obj.hero_window[1] if obj.hero_window else None

    def get_category(self, obj):
        return {'id': obj.category.id, 'name': obj.category.name} if obj.category else None

    def get_reporter(self, obj):
        return {'id': obj.reporter.id, 'name': obj.reporter.name} if obj.reporter else None

    def get_locations(self, obj):
        return [{'id': link.city.id, 'name': link.city.name} for link in obj.locationLinks.all()]

    def get_canEdit(self, obj):
        from .permissions import CONTENT_PUBLISH, CONTENT_WRITE, has_cap
        user = self.context['request'].user
        if has_cap(user, CONTENT_PUBLISH):
            return True
        return has_cap(user, CONTENT_WRITE) and obj.status in ('DRAFT', 'IN_REVIEW') and obj.is_owned_by(user)


class ContentSerializer(ContentListSerializer):
    """The full story for the editor. Status is read-only: it only changes through workflow actions."""
    tags = serializers.SerializerMethodField()
    checks = serializers.SerializerMethodField()
    isLive = serializers.BooleanField(source='is_live', read_only=True)
    submissionId = serializers.SerializerMethodField()
    categoryId = serializers.PrimaryKeyRelatedField(source='category', queryset=Category.objects.all(), allow_null=True, required=False, write_only=True)
    reporterId = serializers.PrimaryKeyRelatedField(source='reporter', queryset=Reporter.objects.all(), allow_null=True, required=False, write_only=True)
    locationIds = serializers.PrimaryKeyRelatedField(queryset=City.objects.all(), many=True, required=False, write_only=True)
    tagNames = serializers.ListField(child=serializers.CharField(max_length=60), max_length=20, required=False, write_only=True)

    class Meta(ContentListSerializer.Meta):
        fields = ContentListSerializer.Meta.fields + (
            'excerpt', 'body', 'tags', 'metaTitle', 'metaDescription', 'ogImage', 'extra', 'readMinutes', 'checks', 'reviewNote',
            'isLive', 'submissionId', 'categoryId', 'reporterId', 'locationIds', 'tagNames',
        )
        read_only_fields = ('status', 'reviewNote', 'publishedAt', 'views', 'readMinutes', 'createdAt', 'updatedAt', 'deletedAt')
        extra_kwargs = {'slug': {'required': False, 'allow_blank': True}}
        validators = []  # slug uniqueness is checked in validate() with a friendlier message

    def get_tags(self, obj):
        return [tag.name for tag in obj.tags.all()]

    def get_submissionId(self, obj):
        submission = getattr(obj, 'submission', None)
        return submission.pk if submission else None

    def get_checks(self, obj):
        return services.publish_checks(obj)

    def validate_body(self, value):
        return clean_html(value)

    def validate_image(self, value):
        return self._web_url(value)

    def validate_ogImage(self, value):
        return self._web_url(value)

    def _web_url(self, value):
        if value and not is_web_url(value):
            raise serializers.ValidationError('Image links must start with https://')
        return value

    def validate_type(self, value):
        if self.instance and self.instance.type != value:
            raise serializers.ValidationError('The story type cannot be changed.')
        return value

    def validate(self, attrs):
        story_type = attrs.get('type') or self.instance.type
        if 'extra' in attrs:
            try:
                attrs['extra'] = clean_extra(story_type, attrs['extra'], self.instance.extra if self.instance else {})
            except serializers.ValidationError as error:
                raise serializers.ValidationError({'extra': error.detail}) from error
        if attrs.get('slug'):
            slug = make_slug(attrs['slug'])
            if not slug:
                raise serializers.ValidationError({'slug': 'Use letters and numbers in the web address.'})
            if services.slug_taken(story_type, slug, self.instance.pk if self.instance else None):
                raise serializers.ValidationError({'slug': 'Another story already uses this web address.'})
            attrs['slug'] = slug
        return attrs

    def _save_relations(self, content, locations, tag_names):
        if locations is not None:
            content.locationLinks.all().delete()
            unique = list({city.pk: city for city in locations}.values())
            ContentLocation.objects.bulk_create(
                [ContentLocation(content=content, city=city, position=i) for i, city in enumerate(unique)]
            )
        if tag_names is not None:
            tags = []
            for name in dict.fromkeys(n.strip().lstrip('#') for n in tag_names):
                if not name:
                    continue
                tag = Tag.objects.filter(name__iexact=name).first()
                if not tag:
                    slug = make_slug(name) or slugify(name, allow_unicode=True) or name
                    if Tag.objects.filter(slug=slug).exists():
                        slug = f'{slug}-{Tag.objects.count() + 1}'
                    tag = Tag.objects.create(name=name, slug=slug)
                tags.append(tag)
            content.tags.set(tags)
        # Drop cached rows so the response shows what was just saved.
        content._prefetched_objects_cache = {}

    def _pop_flags(self, data):
        return {key: data.pop(key) for key in ('isBreaking', 'isFeatured') if key in data}

    def _set_flags(self, content, flags):
        if 'isBreaking' in flags:
            services.set_breaking(content, flags['isBreaking'])
        if 'isFeatured' in flags:
            services.set_hero(content, flags['isFeatured'])

    def create(self, validated_data):
        locations = validated_data.pop('locationIds', None)
        tag_names = validated_data.pop('tagNames', None)
        flags = self._pop_flags(validated_data)
        content = Content(**validated_data)
        self._set_flags(content, flags)
        content.slug = content.slug or services.unique_slug(content.type, content.title, content.id)
        content.readMinutes = read_minutes(content.body)
        content.save()
        self._save_relations(content, locations, tag_names)
        return content

    def update(self, instance, validated_data):
        locations = validated_data.pop('locationIds', None)
        tag_names = validated_data.pop('tagNames', None)
        if validated_data.get('slug') == '':
            # Blank means "make it from the title".
            validated_data['slug'] = services.unique_slug(instance.type, validated_data.get('title', instance.title), instance.id)
        flags = self._pop_flags(validated_data)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        self._set_flags(instance, flags)
        instance.readMinutes = read_minutes(instance.body)
        instance.updatedAt = timezone.now()
        instance.save()
        self._save_relations(instance, locations, tag_names)
        return instance


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = ('id', 'userName', 'action', 'objectType', 'objectId', 'objectTitle', 'detail', 'createdAt')


class MediaAssetSerializer(serializers.ModelSerializer):
    uploadedBy = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = ('id', 'url', 'name', 'alt', 'mimeType', 'size', 'width', 'height', 'uploadedBy', 'createdAt', 'hiddenAt')
        read_only_fields = ('id', 'url', 'mimeType', 'size', 'width', 'height', 'createdAt', 'hiddenAt')

    def get_uploadedBy(self, obj):
        return obj.uploadedBy.name if obj.uploadedBy else ''


class CategoryAdminSerializer(serializers.ModelSerializer):
    storyCount = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ('id', 'slug', 'name', 'storyCount')
        extra_kwargs = {'slug': {'required': False}}

    def create(self, validated_data):
        validated_data['slug'] = make_slug(validated_data.get('slug') or validated_data['name'])
        return super().create(validated_data)


class StateAdminSerializer(serializers.ModelSerializer):
    """A state with its cities as plain names. Removing a city is refused while stories use it."""
    cities = serializers.ListField(child=serializers.CharField(max_length=100), required=False, write_only=True)
    storyCount = serializers.IntegerField(read_only=True)

    class Meta:
        model = State
        fields = ('id', 'slug', 'name', 'cities', 'storyCount')
        extra_kwargs = {'slug': {'required': False}}

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['cities'] = [{'id': city.id, 'name': city.name} for city in sorted(instance.cities.all(), key=lambda c: c.name)]
        return data

    def _save_cities(self, state, names):
        wanted = {name.strip().lower(): name.strip() for name in names if name.strip()}
        existing = {city.name.lower(): city for city in state.cities.all()}
        for key, city in existing.items():
            if key not in wanted:
                if city.contentLinks.exists() or city.reporters.exists():
                    raise serializers.ValidationError({'cities': f'{city.name} is used by a story or reporter, so it cannot be removed.'})
                city.delete()
        for key, name in wanted.items():
            if key not in existing:
                base = make_slug(f'{name} {state.slug}')
                slug, number = base, 2
                while City.objects.filter(slug=slug).exists():
                    slug, number = f'{base}-{number}', number + 1
                City.objects.create(state=state, name=name, slug=slug)
        state._prefetched_objects_cache = {}

    def create(self, validated_data):
        cities = validated_data.pop('cities', [])
        validated_data['slug'] = make_slug(validated_data.get('slug') or validated_data['name'])
        state = super().create(validated_data)
        self._save_cities(state, cities)
        return state

    def update(self, instance, validated_data):
        cities = validated_data.pop('cities', None)
        state = super().update(instance, validated_data)
        if cities is not None:
            self._save_cities(state, cities)
        return state


class ReporterAdminSerializer(serializers.ModelSerializer):
    locationId = serializers.PrimaryKeyRelatedField(source='location', queryset=City.objects.all(), allow_null=True, required=False)
    userId = serializers.PrimaryKeyRelatedField(source='user', queryset=User.objects.all(), allow_null=True, required=False)
    storyCount = serializers.IntegerField(read_only=True)

    class Meta:
        model = Reporter
        fields = ('id', 'slug', 'name', 'designation', 'bio', 'photo', 'twitter', 'instagram', 'email', 'locationId', 'userId', 'storyCount')
        extra_kwargs = {'slug': {'required': False}, 'photo': {'required': False, 'allow_blank': True}}

    def validate_userId(self, value):
        taken = Reporter.objects.filter(user=value).exclude(pk=self.instance.pk if self.instance else None)
        if value and taken.exists():
            raise serializers.ValidationError('This login is already linked to another reporter.')
        return value

    def create(self, validated_data):
        base = make_slug(validated_data.get('slug') or validated_data['name']) or 'reporter'
        slug, number = base, 2
        while Reporter.objects.filter(slug=slug).exists():
            slug, number = f'{base}-{number}', number + 1
        validated_data['slug'] = slug
        return super().create(validated_data)


class TeamMemberAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamMember
        fields = '__all__'
        extra_kwargs = {'photo': {'required': False, 'allow_blank': True}}


class UserAdminSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, min_length=8, max_length=128)
    reporterName = serializers.SerializerMethodField()
    locked = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'name', 'email', 'role', 'is_active', 'password', 'reporterName', 'mustChangePassword', 'locked', 'createdAt')
        read_only_fields = ('id', 'mustChangePassword', 'createdAt')

    def get_locked(self, obj):
        return is_locked(obj)

    def get_reporterName(self, obj):
        profile = getattr(obj, 'reporterProfile', None)
        return profile.name if profile else ''

    def validate_password(self, value):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(value, self.instance)
        except ValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def validate(self, attrs):
        if not self.instance and not attrs.get('password'):
            raise serializers.ValidationError({'password': 'Set a password with at least 8 characters.'})
        user = self.instance
        if user and user.role == UserRole.SUPER_ADMIN:
            loses_access = attrs.get('role', user.role) != UserRole.SUPER_ADMIN or attrs.get('is_active') is False
            others = User.objects.filter(role=UserRole.SUPER_ADMIN, is_active=True).exclude(pk=user.pk)
            if loses_access and not others.exists():
                raise serializers.ValidationError({'role': 'This is the only Super Admin. Make someone else Super Admin first.'})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(mustChangePassword=True, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        if password:
            instance.set_password(password)
            instance.failedLogins, instance.lockedUntil = 0, None
            # Someone else knows this password now, so its owner has to pick a new one.
            instance.mustChangePassword = instance.pk != self.context['request'].user.pk
        return super().update(instance, validated_data)


class CommentAdminSerializer(serializers.ModelSerializer):
    story = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ('id', 'name', 'message', 'status', 'createdAt', 'story')
        read_only_fields = ('id', 'name', 'message', 'createdAt')

    def get_story(self, obj):
        content = obj.content
        return {'id': content.id, 'title': content.title, 'type': content.type, 'slug': content.slug} if content else None


class ContactAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactSubmission
        fields = '__all__'
        read_only_fields = ('id', 'name', 'email', 'department', 'message', 'submittedAt')


class SubscriberAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = '__all__'
        read_only_fields = ('id', 'email', 'subscribedAt')


class AdvertisementAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Advertisement
        fields = '__all__'
        read_only_fields = ('id', 'impressions', 'clicks', 'createdAt')

    def validate(self, attrs):
        for key in ('creativeUrl', 'targetUrl'):
            if attrs.get(key) and not is_web_url(attrs[key]):
                raise serializers.ValidationError({key: 'Links must start with https://'})
        return attrs


class EpisodeAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = PodcastEpisode
        fields = '__all__'
        read_only_fields = ('id', 'plays', 'createdAt', 'podcast')
        validators = []
        extra_kwargs = {
            'slug': {'required': False}, 'episodeNumber': {'required': False}, 'duration': {'required': False, 'allow_blank': True},
        }

    def validate(self, attrs):
        for key in ('audioUrl', 'cover', 'youtubeUrl', 'spotifyUrl', 'applePodcastsUrl'):
            if attrs.get(key) and not is_web_url(attrs[key]):
                raise serializers.ValidationError({key: 'Links must start with https://'})
        number = attrs.get('episodeNumber')
        if number is not None:
            same = PodcastEpisode.objects.filter(episodeNumber=number).exclude(pk=self.instance.pk if self.instance else None)
            if same.exists():
                raise serializers.ValidationError({'episodeNumber': f'Episode {number} already exists.'})
        return attrs


class VideoAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Video
        fields = ('id', 'slug', 'title', 'category', 'thumbnail', 'youtubeId', 'duration', 'status', 'views', 'publishedAt', 'createdAt')
        read_only_fields = ('id', 'views', 'createdAt')
        extra_kwargs = {
            'slug': {'required': False}, 'thumbnail': {'required': False}, 'duration': {'required': False, 'allow_blank': True},
        }

    def validate_youtubeId(self, value):
        import re
        if not re.fullmatch(r'[\w-]{11}', value):
            raise serializers.ValidationError('This is not a YouTube video id.')
        return value
