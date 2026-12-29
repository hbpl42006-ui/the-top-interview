import urllib.request
from urllib.parse import urlparse

from django.core.management.base import BaseCommand

from core.cloudinary_uploads import delete_public_file
from submissions import media as files
from submissions.models import SubmissionMedia


class Command(BaseCommand):
    help = (
        'Moves old submission files from public links into private storage. Only lists them unless --apply is given. '
        'Add --delete-public to also remove the public copies from Cloudinary.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true')
        parser.add_argument('--delete-public', action='store_true')

    def handle(self, *args, **options):
        for row in SubmissionMedia.objects.exclude(externalUrl='').filter(deletedAt__isnull=True).select_related('submission'):
            label = f'{row.submission} file {row.pk[-6:].upper()}'
            if not options['apply']:
                self.stdout.write(f'{label}: on a public link')
                continue
            url = row.externalUrl
            if urlparse(url).scheme != 'https' or urlparse(url).hostname != 'res.cloudinary.com':
                self.stdout.write(self.style.WARNING(f'{label}: not a Cloudinary link, left as it is'))
                continue
            try:
                with urllib.request.urlopen(url, timeout=60) as response:
                    data = response.read(files.VIDEO_MAX_BYTES + 1)
                fresh, (extension, raw), clean = files.prepare(url.rsplit('/', 1)[-1], data)
            except (OSError, files.MediaError) as error:
                self.stdout.write(self.style.ERROR(f'{label}: {error}'))
                continue
            for name in ('originalName', 'mimeType', 'size', 'sha256', 'metadata', 'scan'):
                setattr(row, name, getattr(fresh, name))
            files.store(row.submission, (row, (extension, raw), clean))
            note = 'moved'
            if options['delete_public']:
                note += ', public copy removed' if delete_public_file(url) else ', PUBLIC COPY COULD NOT BE REMOVED: delete it in Cloudinary by hand'
            row.externalUrl = ''
            row.save(update_fields=['externalUrl'])
            type(row.submission).objects.filter(pk=row.submission_id, mediaUrl=url).update(mediaUrl=None)
            self.stdout.write(f'{label}: {note}')
        if not options['apply']:
            self.stdout.write(self.style.WARNING('Nothing was changed. Add --apply to move them.'))
