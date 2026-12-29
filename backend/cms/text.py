"""Text helpers for story bodies and slugs."""
import html
import re
import unicodedata
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlparse

import nh3

ALLOWED_TAGS = {
    'p', 'br', 'h2', 'h3', 'h4', 'strong', 'em', 'u', 's', 'a', 'blockquote',
    'ul', 'ol', 'li', 'img', 'figure', 'figcaption', 'hr',
}
ALLOWED_ATTRIBUTES = {'a': {'href', 'title'}, 'img': {'src', 'alt', 'title'}}
BLOCK_TAGS = {'p', 'h2', 'h3', 'h4', 'li', 'blockquote', 'figcaption'}


def clean_html(value):
    """Keep only the formatting the editor offers. Scripts, styles and Word markup are removed."""
    cleaned = nh3.clean(
        value or '',
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        url_schemes={'http', 'https', 'mailto', 'tel'},
        link_rel='noopener',
    )
    return re.sub(r'<p>(?:\s|&nbsp;|\u00a0|<br>)*</p>', '', cleaned).strip()


def text_to_html(value):
    """Plain text with blank lines between paragraphs, as the old editor stored it."""
    paragraphs = [part.strip() for part in re.split(r'\n{2,}', (value or '').replace('\r\n', '\n')) if part.strip()]
    return ''.join(f"<p>{html.escape(part, quote=False).replace(chr(10), '<br>')}</p>" for part in paragraphs)


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = ['']

    def handle_starttag(self, tag, attrs):
        if tag in BLOCK_TAGS:
            self.blocks.append('')
        elif tag == 'br':
            self.blocks[-1] += '\n'

    def handle_endtag(self, tag):
        if tag in BLOCK_TAGS:
            self.blocks.append('')

    def handle_data(self, data):
        self.blocks[-1] += data


def html_to_text(value):
    """The old plain text format, still served as `body` by the public API."""
    parser = _TextExtractor()
    parser.feed(value or '')
    parser.close()
    return '\n\n'.join(block.strip() for block in parser.blocks if block.strip())


def read_minutes(value):
    return max(1, round(len(html_to_text(value).split()) / 200))


def embed_url(value):
    """Editors paste normal YouTube links; the site needs the embed address."""
    value = (value or '').strip()
    if not value:
        return ''
    url = urlparse(value)
    host = (url.hostname or '').removeprefix('www.').removeprefix('m.')
    video_id = ''
    if host == 'youtu.be':
        video_id = url.path.strip('/')
    elif host == 'youtube.com':
        parts = url.path.strip('/').split('/')
        if parts[0] == 'watch':
            video_id = parse_qs(url.query).get('v', [''])[0]
        elif parts[0] in {'shorts', 'live'} and len(parts) > 1:
            video_id = parts[1]
    return f'https://www.youtube.com/embed/{video_id}' if re.fullmatch(r'[\w-]{11}', video_id) else value


CONSONANTS = dict(zip(
    'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ',
    ('k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h l').split(),
))
NUKTA_CONSONANTS = {'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'd', 'ढ': 'dh', 'फ': 'f'}
VOWELS = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai',
    'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e',
}
MATRAS = {
    'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai',
    'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
}
VIRAMA = '्'
NUKTA = '़'


def romanize(value):
    """Readable Latin letters for Devanagari, so Hindi titles still get a useful web address."""
    chars = list(unicodedata.normalize('NFD', value))
    out = []
    i = 0
    while i < len(chars):
        char = chars[i]
        i += 1
        if char in CONSONANTS:
            sound = CONSONANTS[char]
            if i < len(chars) and chars[i] == NUKTA:
                sound = NUKTA_CONSONANTS.get(char, sound)
                i += 1
            following = chars[i] if i < len(chars) else ''
            if following in MATRAS:
                out.append(sound + MATRAS[following])
                i += 1
            elif following == VIRAMA:
                out.append(sound)
                i += 1
            else:
                # The inherent "a" is silent at the end of a word.
                ends_word = not ('\u0900' <= following <= '\u0963')
                starts_word = not out or not out[-1][-1:].isalpha()
                out.append(sound + ('' if ends_word and not starts_word else 'a'))
        elif char in VOWELS:
            out.append(VOWELS[char])
        elif char in 'ंँ':
            out.append('n')
        elif char == 'ः':
            out.append('h')
        elif '०' <= char <= '९':
            out.append(str(ord(char) - ord('०')))
        elif char not in (VIRAMA, NUKTA, '\u200c', '\u200d'):
            out.append(char)
    return ''.join(out)


def make_slug(value, max_length=90):
    text = unicodedata.normalize('NFKD', romanize(value or '')).encode('ascii', 'ignore').decode().lower()
    text = re.sub(r"['’]", '', text)
    slug = re.sub(r'[^a-z0-9]+', '-', text).strip('-')
    if len(slug) > max_length:
        slug = slug[:max_length].rsplit('-', 1)[0]
    return slug
