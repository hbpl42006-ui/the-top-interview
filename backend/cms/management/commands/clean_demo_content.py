from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from cms.models import AuditLog, Content, StoryStatus
from media_content.models import PodcastEpisode, Video

DEMO_IMAGE = Q(image__contains='picsum.photos') | Q(image__contains='pravatar.cc')
DEMO_VIDEO_ID = 'dQw4w9WgXcQ'


class Command(BaseCommand):
    help = (
        'Takes demo stories and podcasts off the website and removes their "Verified" labels. '
        'Only lists them unless --apply is given. Nothing is deleted.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Make the changes.')
        parser.add_argument('--keep', nargs='*', default=[], metavar='SLUG', help='Slugs to leave alone.')

    def handle(self, *args, **options):
        stories = Content.objects.filter(DEMO_IMAGE, deletedAt__isnull=True).exclude(slug__in=options['keep'])
        episodes = PodcastEpisode.objects.filter(audioUrl__contains='soundhelix.com').exclude(slug__in=options['keep'])
        videos = Video.objects.filter(youtubeId=DEMO_VIDEO_ID).exclude(slug__in=options['keep'])
        for story in stories:
            label = ' [fact check: %s]' % story.extra['factCheck'] if story.extra.get('factCheck') else ''
            self.stdout.write(f'{story.type:15} {story.status:10} {story.slug}{label}')
        for row in [*episodes, *videos]:
            self.stdout.write(f'{type(row).__name__:15} {row.status:10} {row.slug}')
        if not options['apply']:
            self.stdout.write(self.style.WARNING('Nothing was changed. Add --apply to archive these.'))
            return
        with transaction.atomic():
            now = timezone.now()
            for story in stories:
                story.extra.pop('factCheck', None)
                if story.status != StoryStatus.DRAFT:
                    story.status = StoryStatus.ARCHIVED
                story.updatedAt = now
                story.save(update_fields=['extra', 'status', 'updatedAt'])
                AuditLog.objects.create(
                    userName='clean_demo_content', action='archived', objectType='Content', objectId=story.pk, objectTitle=story.title,
                )
            episodes.update(status='UNPUBLISHED')
            videos.update(status='UNPUBLISHED')
        self.stdout.write(self.style.SUCCESS('Done. Archived stories can be brought back from the admin.'))
