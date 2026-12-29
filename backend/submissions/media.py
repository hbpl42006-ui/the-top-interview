"""Checks reader files, reads their hidden details, and makes a copy without them."""
import hashlib
import io
import os
import re
import socket
import struct
from datetime import datetime, timedelta

from django.core import signing
from django.core.files.base import ContentFile
from PIL import ExifTags, Image, ImageOps

from .models import ScanResult, SubmissionMedia

IMAGE_MAX_BYTES = 10 * 1024 * 1024
VIDEO_MAX_BYTES = 20 * 1024 * 1024
TOTAL_MAX_BYTES = 25 * 1024 * 1024
MAX_FILES = 5
PUBLIC_MAX_SIDE = 2400
EXTENSIONS = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'video/mp4': 'mp4'}
MP4_BRANDS = {b'isom', b'iso2', b'iso4', b'iso5', b'iso6', b'mp41', b'mp42', b'avc1', b'M4V ', b'MSNV', b'dash', b'3gp4', b'3gp5'}

LINK_SECONDS = 10 * 60
LINK_SALT = 'submission-media-link'
DRAFT_SALT = 'submission-media-draft'


class MediaError(Exception):
    """The message can be shown to the person who sent the file."""


def real_type(head):
    """The type from the file's own first bytes. The name and the browser's claim are not trusted."""
    if head.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg'
    if head.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'image/png'
    if head[:4] == b'RIFF' and head[8:12] == b'WEBP':
        return 'image/webp'
    if head[4:8] == b'ftyp':
        if head[8:12] in (b'avif', b'avis'):
            return 'image/avif'
        if head[8:12] in MP4_BRANDS:
            return 'video/mp4'
    return ''


def check_batch(files):
    if len(files) > MAX_FILES:
        raise MediaError(f'Send up to {MAX_FILES} files at a time.')
    if sum(file.size for file in files) > TOTAL_MAX_BYTES:
        raise MediaError('All files together must be 25 MB or smaller.')


# Pictures

def _degrees(parts, ref):
    degrees, minutes, seconds = (float(part) for part in parts)
    value = degrees + minutes / 60 + seconds / 3600
    return round(-value if str(ref).upper() in ('S', 'W') else value, 6)


def _image_details(image):
    exif = image.getexif()
    details = {'width': image.width, 'height': image.height}
    camera = ' '.join(str(exif.get(tag) or '').strip('\x00 ') for tag in (271, 272)).strip()
    if camera:
        details['camera'] = camera[:100]
    taken = exif.get_ifd(ExifTags.IFD.Exif).get(36867) or exif.get(306)
    if taken:
        try:
            details['takenAt'] = datetime.strptime(str(taken).strip('\x00 '), '%Y:%m:%d %H:%M:%S').isoformat()
        except ValueError:
            pass
    gps = exif.get_ifd(ExifTags.IFD.GPSInfo)
    try:
        details['latitude'], details['longitude'] = _degrees(gps[2], gps[1]), _degrees(gps[4], gps[3])
    except (KeyError, TypeError, ValueError, ZeroDivisionError):
        details.pop('latitude', None)
    return details


def _read_image(data):
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.load()
            details = _image_details(image)
            clean = ImageOps.exif_transpose(image)
            clean.thumbnail((PUBLIC_MAX_SIDE, PUBLIC_MAX_SIDE))
            has_alpha = clean.mode in ('RGBA', 'LA', 'PA') or 'transparency' in clean.info
            clean = clean.convert('RGBA' if has_alpha else 'RGB')
            # Drawing onto a new picture leaves every hidden block behind. Only the colour profile is kept.
            fresh = Image.new(clean.mode, clean.size)
            fresh.paste(clean)
            out = io.BytesIO()
            options = {'icc_profile': image.info.get('icc_profile')} if image.info.get('icc_profile') else {}
            if has_alpha:
                fresh.save(out, 'PNG', optimize=True, **options)
            else:
                fresh.save(out, 'JPEG', quality=88, optimize=True, **options)
    except Exception as error:  # Pillow raises many different errors for broken files
        raise MediaError('This photo could not be opened. Please send another copy.') from error
    return details, out.getvalue(), 'png' if has_alpha else 'jpg'


# Videos

HIDDEN_BOXES = {b'udta', b'meta', b'uuid', b'XMP_', b'free', b'skip'}
PLACE = re.compile(rb'([+-]\d{1,2}\.\d+)([+-]\d{1,3}\.\d+)')


def _boxes(data, start, end):
    while start + 8 <= end:
        size, kind = struct.unpack_from('>I4s', data, start)
        header = 8
        if size == 1:
            if start + 16 > end:
                raise ValueError('cut box')
            size, header = struct.unpack_from('>Q', data, start + 8)[0], 16
        elif size == 0:
            size = end - start
        if size < header or start + size > end:
            raise ValueError('bad box size')
        yield kind, start, start + header, start + size
        start += size


def _track_kind(data, start, end):
    for kind, _, body, stop in _boxes(data, start, end):
        if kind == b'mdia':
            for inner, _, inner_body, _ in _boxes(data, body, stop):
                if inner == b'hdlr':
                    return bytes(data[inner_body + 8:inner_body + 12])
    return b''


def strip_video(raw):
    """
    Blanks the parts of an MP4 that hold notes about it (place, phone model, editing software).
    The blanked parts keep their size, so the video itself is untouched.
    """
    data = bytearray(raw)
    details = {}
    seen = set()

    def walk(start, end):
        for kind, at, body, stop in _boxes(data, start, end):
            seen.add(kind)
            if kind in HIDDEN_BOXES:
                place = PLACE.search(data, body, stop)
                if place and 'latitude' not in details:
                    details['latitude'], details['longitude'] = float(place[1]), float(place[2])
                data[at + 4:at + 8] = b'free'
                data[body:stop] = bytes(stop - body)
            elif kind == b'mvhd':
                wide = data[body] == 1
                created, _, scale, length = struct.unpack_from('>QQIQ' if wide else '>IIII', data, body + 4)
                if created > 2082844800:  # seconds from 1904 to 1970
                    details['takenAt'] = (datetime(1904, 1, 1) + timedelta(seconds=created)).isoformat()
                if scale:
                    details['seconds'] = round(length / scale)
            elif kind == b'trak':
                if _track_kind(data, body, stop) not in (b'vide', b'soun', b'text', b'sbtl', b'subt'):
                    details['hiddenTrack'] = True
                walk(body, stop)
            elif kind == b'moov':
                walk(body, stop)

    try:
        walk(0, len(data))
    except (ValueError, IndexError, struct.error, OverflowError) as error:
        raise MediaError('This video could not be opened. Please send another copy.') from error
    if b'moov' not in seen:
        raise MediaError('This video could not be opened. Please send another copy.')
    # Some cameras record the place second by second in a track of its own. That cannot be blanked safely.
    return details, None if details.get('hiddenTrack') else bytes(data)


# Virus scan

def scan(data):
    """Asks ClamAV when CLAMAV_HOST is set. Without it, editors see that the file was not scanned."""
    host = os.getenv('CLAMAV_HOST')
    if not host:
        return ScanResult.NOT_SCANNED
    try:
        with socket.create_connection((host, int(os.getenv('CLAMAV_PORT') or 3310)), timeout=15) as sock:
            sock.sendall(b'zINSTREAM\0')
            for start in range(0, len(data), 65536):
                part = data[start:start + 65536]
                sock.sendall(struct.pack('>I', len(part)) + part)
            sock.sendall(struct.pack('>I', 0))
            answer = sock.recv(4096)
    except (OSError, ValueError):
        return ScanResult.NOT_SCANNED
    if b'FOUND' in answer:
        return ScanResult.INFECTED
    return ScanResult.CLEAN if b'OK' in answer else ScanResult.NOT_SCANNED


def prepare(name, data):
    """Checks one file and returns an unsaved SubmissionMedia plus the two files to store with it."""
    kind = real_type(data[:16])
    if not kind:
        raise MediaError('Send a JPG, PNG, WebP or AVIF photo, or an MP4 video.')
    limit = VIDEO_MAX_BYTES if kind == 'video/mp4' else IMAGE_MAX_BYTES
    if len(data) > limit:
        raise MediaError('Videos must be 20 MB or smaller.' if kind == 'video/mp4' else 'Photos must be 10 MB or smaller.')
    result = scan(data)
    if result == ScanResult.INFECTED:
        details, clean, extension = {}, None, ''
    elif kind == 'video/mp4':
        details, clean = strip_video(data)
        extension = 'mp4'
    else:
        details, clean, extension = _read_image(data)
    media = SubmissionMedia(
        originalName=os.path.basename(name or '')[:255], mimeType=kind, size=len(data),
        sha256=hashlib.sha256(data).hexdigest(), metadata=details, scan=result,
    )
    return media, (EXTENSIONS[kind], data), (extension, clean) if clean else None


def store(submission, prepared):
    media, (extension, data), clean = prepared
    media.submission = submission
    # File names are the row's id: nothing the sender typed reaches the disk.
    media.file.save(f'{media.pk}.{extension}', ContentFile(data), save=False)
    if clean:
        media.cleanFile.save(f'{media.pk}-clean.{clean[0]}', ContentFile(clean[1]), save=False)
    media.save()
    return media


def erase(media):
    """Removes the files for good but keeps the row, so the record of what was sent stays complete."""
    from django.utils import timezone
    for field in (media.file, media.cleanFile):
        if field:
            field.delete(save=False)
    media.externalUrl = ''
    media.metadata = {}
    media.deletedAt = timezone.now()
    media.save()


# Links

def link_token(media, original=False, download_name=''):
    return signing.dumps({'m': media.pk, 'o': int(original), 'n': download_name}, salt=LINK_SALT)


def draft_token(media):
    return signing.dumps(media.pk, salt=DRAFT_SALT)


def media_from_token(token):
    """Returns (media, original, download name) or None. Draft links work while the article is not published."""
    try:
        data = signing.loads(token, salt=LINK_SALT, max_age=LINK_SECONDS)
    except signing.BadSignature:
        try:
            media = SubmissionMedia.objects.select_related('submission').get(pk=signing.loads(token, salt=DRAFT_SALT), deletedAt__isnull=True)
        except (signing.BadSignature, SubmissionMedia.DoesNotExist):
            return None
        return (media, False, '') if media.submission.article_id else None
    media = SubmissionMedia.objects.filter(pk=data['m'], deletedAt__isnull=True).first()
    return (media, bool(data['o']), data['n']) if media else None
