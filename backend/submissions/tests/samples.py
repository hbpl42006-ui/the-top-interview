"""Small real files for the tests, built in memory."""
import io
import struct

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

LATITUDE, LONGITUDE = 26.689297, 84.168598


def _dms(value):
    degrees = int(value)
    minutes = int((value - degrees) * 60)
    return (float(degrees), float(minutes), round((value - degrees - minutes / 60) * 3600, 4))


def photo(name='photo.jpg', color='red', kind='JPEG', gps=True):
    image = Image.new('RGB', (640, 480), color)
    exif = Image.Exif()
    exif[271], exif[272] = 'TestPhone', 'Model 9'
    exif.get_ifd(0x8769)[36867] = '2026:12:20 08:15:00'
    if gps:
        exif.get_ifd(0x8825).update({1: 'N', 2: _dms(LATITUDE), 3: 'E', 4: _dms(LONGITUDE)})
    out = io.BytesIO()
    image.save(out, kind, **({'exif': exif} if kind == 'JPEG' else {}))
    return SimpleUploadedFile(name, out.getvalue(), 'image/jpeg')


def box(kind, *parts):
    body = b''.join(parts)
    return struct.pack('>I4s', len(body) + 8, kind) + body


def video(name='clip.mp4', handler=b'vide', place=b'+26.6892+084.1685/'):
    header = box(b'mvhd', bytes(4), struct.pack('>IIII', 3870000000, 0, 1000, 9000), bytes(80))
    track = box(b'trak', box(b'mdia', box(b'hdlr', bytes(8), handler, bytes(12))))
    notes = box(b'udta', box(b'\xa9xyz', struct.pack('>HH', len(place), 0), place), box(b'\xa9mod', b'TestPhone 9'))
    data = box(b'ftyp', b'isom', bytes(4), b'mp42') + box(b'moov', header, track, notes) + box(b'mdat', b'the video itself')
    return SimpleUploadedFile(name, data, 'video/mp4')
