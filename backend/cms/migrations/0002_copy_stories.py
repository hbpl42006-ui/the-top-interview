"""
Copies every story from the four old tables into Content, keeping ids, slugs,
dates and view counts. The old tables are not changed, so going back is safe.
"""
from datetime import timezone as dt_timezone

from django.db import migrations
from django.utils import timezone

from cms.text import make_slug, read_minutes, text_to_html


def ensure_aware(value):
    """Prisma stores timestamps without a time zone (UTC); make them aware for Django."""
    if value is not None and timezone.is_naive(value):
        return timezone.make_aware(value, dt_timezone.utc)
    return value


def copied_status(row, now):
    """Old status and date -> (status, publishedAt), without changing what readers can see today."""
    if row.status == 'PUBLISHED':
        date = ensure_aware(row.publishedAt or row.createdAt)
        # The old site ignored the date, so a future one was already public. Keep it public.
        return 'PUBLISHED', min(date, now)
    if row.status == 'SCHEDULED' and row.publishedAt and ensure_aware(row.publishedAt) > now:
        return 'PUBLISHED', ensure_aware(row.publishedAt)  # shown as "Scheduled"
    if row.status == 'UNPUBLISHED':
        return 'ARCHIVED', ensure_aware(row.publishedAt)
    # Drafts, and scheduled stories whose time passed without them ever going live.
    return 'DRAFT', None


def section_category(Category, name):
    category = Category.objects.filter(name=name).first()
    if category:
        return category
    slug = make_slug(name)
    if Category.objects.filter(slug=slug).exists():
        slug = f'{slug}-stories'
    return Category.objects.create(name=name, slug=slug)


def without_empty(values):
    return {key: value for key, value in values.items() if value not in (None, '')}


def copy_stories(apps, schema_editor):
    Content = apps.get_model('cms', 'Content')
    ContentLocation = apps.get_model('cms', 'ContentLocation')
    Category = apps.get_model('core', 'Category')
    City = apps.get_model('core', 'City')
    NewsArticle = apps.get_model('news', 'NewsArticle')
    GroundReport = apps.get_model('news', 'GroundReport')
    SpecialReport = apps.get_model('news', 'SpecialReport')
    Comment = apps.get_model('news', 'Comment')
    Interview = apps.get_model('media_content', 'Interview')
    now = timezone.now()
    stories, places = [], []

    def add(row, story_type, city_id=None, **fields):
        status, published_at = copied_status(row, now)
        body = text_to_html(getattr(row, 'body', ''))
        fields.setdefault('readMinutes', read_minutes(body))
        stories.append(Content(
            id=row.id, slug=row.slug, type=story_type, status=status, publishedAt=published_at, body=body, views=row.views,
            createdAt=ensure_aware(row.createdAt),
            updatedAt=ensure_aware(getattr(row, 'updatedAt', None) or row.publishedAt or row.createdAt), **fields,
        ))
        if city_id:
            places.append(ContentLocation(content_id=row.id, city_id=city_id))

    for row in NewsArticle.objects.all():
        add(row, 'NEWS', row.city_id, title=row.headline, excerpt=row.excerpt, image=row.image, category_id=row.category_id,
            reporter_id=row.reporter_id, isBreaking=row.isBreaking, isFeatured=row.isFeatured, readMinutes=row.readMinutes,
            extra=without_empty({
                'subheadline': row.subheadline, 'videoUrl': row.videoUrl, 'contentLabel': row.contentLabel,
                'factCheck': row.factCheck, 'quoteText': row.quoteText, 'quoteAttribution': row.quoteAttribution,
                'keyPoints': row.keyPoints, 'locationLabel': row.locationLabel,
            }))

    if GroundReport.objects.exists():
        category = section_category(Category, 'Ground Reports')
        for row in GroundReport.objects.all():
            add(row, 'GROUND_REPORT', row.city_id, title=row.headline, excerpt=row.excerpt, image=row.image, category=category,
                reporter_id=row.reporter_id, extra=without_empty({
                    'videoUrl': row.videoUrl, 'duration': row.duration, 'mapQuery': row.mapQuery, 'locationLabel': row.locationLabel,
                }))

    if Interview.objects.exists():
        category = section_category(Category, 'Interviews')
        for row in Interview.objects.select_related('guest'):
            add(row, 'INTERVIEW', title=row.topic, excerpt=row.excerpt, image=row.thumbnail, category=category,
                reporter_id=row.reporter_id, extra=without_empty({
                    'videoUrl': row.videoUrl, 'duration': row.duration, 'interviewCategory': row.category, 'guestId': row.guest_id,
                    'guestName': row.guest.name, 'guestDesignation': row.guest.designation, 'guestPhoto': row.guest.photo,
                }))

    if SpecialReport.objects.exists():
        category = section_category(Category, 'Special Reports')
        cities = {city.name.lower(): city.id for city in City.objects.all()}
        for row in SpecialReport.objects.all():
            place = (row.location or '').split(',')[0].strip().lower()
            words = ' '.join(str(chapter.get('body', '')) for chapter in row.chapters or [] if isinstance(chapter, dict))
            add(row, 'SPECIAL_REPORT', cities.get(place), title=row.title, excerpt=row.dek, image=row.image, category=category,
                readMinutes=read_minutes(words), extra=without_empty({
                    'chapters': row.chapters, 'timeline': row.timeline, 'locationLabel': row.location,
                }))

    Content.objects.bulk_create(stories, batch_size=200)
    ContentLocation.objects.bulk_create(places, batch_size=200)
    copy_tags(Content, schema_editor)

    copied = {story.id for story in stories}
    for article_id in set(Comment.objects.exclude(article=None).values_list('article_id', flat=True)) & copied:
        Comment.objects.filter(article_id=article_id).update(content_id=article_id)


def copy_tags(Content, schema_editor):
    """
    Article tags live in a join table that Django does not manage. The live
    database has Prisma's column names (A, B); a database made by Django has its own.
    """
    connection = schema_editor.connection
    if '_ArticleTags' not in connection.introspection.table_names():
        return
    with connection.cursor() as cursor:
        columns = {column.name for column in connection.introspection.get_table_description(cursor, '_ArticleTags')}
        article, tag = ('A', 'B') if 'A' in columns else ('newsarticle_id', 'tag_id')
        cursor.execute(
            f'SELECT t."{article}", t."{tag}" FROM "_ArticleTags" t '
            f'JOIN "NewsArticle" a ON a."id" = t."{article}" JOIN "Tag" g ON g."id" = t."{tag}"'
        )
        rows = cursor.fetchall()
    Link = Content.tags.through
    links = [Link(content_id=content_id, tag_id=tag_id) for content_id, tag_id in rows]
    Link.objects.bulk_create(links, batch_size=500)


def check_going_back(apps, schema_editor):
    """The old tables still hold the old stories. Stop if newer work would be lost."""
    Content = apps.get_model('cms', 'Content')
    Comment = apps.get_model('news', 'Comment')
    old = set()
    for app, model in (('news', 'NewsArticle'), ('news', 'GroundReport'), ('news', 'SpecialReport'), ('media_content', 'Interview')):
        old |= set(apps.get_model(app, model).objects.values_list('id', flat=True))
    new_stories = Content.objects.exclude(id__in=old).count()
    new_comments = Comment.objects.filter(article=None).count()
    if new_stories or new_comments:
        raise RuntimeError(
            f'{new_stories} stories and {new_comments} comments exist only in the new tables. '
            'Export or delete them before undoing this migration.'
        )
    Comment.objects.update(content=None)
    Content.objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [
        ('cms', '0001_shared_content'),
        ('core', '0002_shared_content'),
        ('news', '0003_shared_content'),
        ('media_content', '0001_initial'),
    ]
    operations = [migrations.RunPython(copy_stories, check_going_back)]
