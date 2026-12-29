"""Hints for editors: likely junk, possible duplicates and possible accusations. Nothing is rejected here."""
import hashlib
import hmac
import re
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

MIN_TEXT = 50
SPAM_FLAGS = {'short_text', 'repeated_letters', 'no_vowels', 'same_sender', 'empty_media', 'robot'}
FLAG_LABELS = {
    'short_text': 'Very short text',
    'repeated_letters': 'Repeated letters',
    'no_vowels': 'Random letters',
    'same_sender': 'Same text from the same connection within 24 hours',
    'empty_media': 'An attached file was empty',
    'robot': 'Filled in a field that people cannot see',
    'accusation': 'May accuse a person or organisation',
}
ACCUSATION = re.compile(
    r'corrupt|brib|scam|fraud|embezzl|misconduct|harass|molest|rape|murder|illegal|extort|divert|siphon|ghoos|rishwat|ghotala|'
    r'भ्रष्ट|घूस|रिश्वत|घोटाल|धोखाधड़ी|ग़बन|गबन|वसूली|उत्पीड़न|छेड़छाड़|बलात्कार|हत्या|अवैध|फर्जी|फर्ज़ी|लूट',
    re.IGNORECASE,
)


def text_flags(text):
    flags = []
    if len(text.strip()) < MIN_TEXT:
        flags.append('short_text')
    letter = r'[^\W\d_]'
    if re.search(rf'({letter})\1{{3,}}', text, re.IGNORECASE) or re.search(rf'({letter}{{2,3}})\1{{2,}}', text, re.IGNORECASE):
        flags.append('repeated_letters')
    # Only for words in English letters. Hindi writes most vowels as signs, so this test would be wrong there.
    words = re.findall(r'[a-z]{5,}', text.lower())
    odd = [word for word in words if len(re.findall('[aeiou]', word)) < len(word) * 0.15 or re.search('[^aeiouy]{6,}', word)]
    if words and len(odd) * 2 >= len(words):
        flags.append('no_vowels')
    if ACCUSATION.search(text):
        flags.append('accusation')
    return flags


def text_key(text):
    return hashlib.sha256(' '.join(re.findall(r'\w+', text.lower())).encode()).hexdigest()


def ip_hash(address):
    return hmac.new(settings.SECRET_KEY.encode(), f'submission:{address}'.encode(), hashlib.sha256).hexdigest()


def _pieces(text):
    text = ' '.join(text.lower().split())
    return {text[i:i + 4] for i in range(max(1, len(text) - 3))}


def similarity(first, second):
    a, b = _pieces(first), _pieces(second)
    return len(a & b) / len(a | b)


def find_duplicate(submission, hashes=()):
    """The oldest submission with the same file, the same text or nearly the same text."""
    from .models import NewsSubmission, SubmissionMedia
    if hashes:
        same_file = SubmissionMedia.objects.filter(sha256__in=[h for h in hashes if h]).exclude(submission_id=submission.pk).order_by('createdAt').first()
        if same_file:
            return same_file.submission
    others = NewsSubmission.objects.exclude(pk=submission.pk).filter(submittedAt__lte=submission.submittedAt)
    same_text = others.filter(textKey=submission.textKey).order_by('submittedAt').first()
    if same_text:
        return same_text
    recent = others.filter(submittedAt__gte=submission.submittedAt - timedelta(days=60)).order_by('-submittedAt').only('id', 'description')[:300]
    matches = [other for other in recent if similarity(submission.description, other.description) >= 0.6]
    return matches[-1] if matches else None


def review(submission, hashes=(), extra_flags=()):
    """Fills in the hints on a saved submission."""
    submission.textKey = text_key(submission.description)
    flags = text_flags(submission.description) + list(extra_flags)
    if submission.ipHash and type(submission).objects.filter(
        ipHash=submission.ipHash, textKey=submission.textKey, submittedAt__gte=timezone.now() - timedelta(hours=24),
    ).exclude(pk=submission.pk).exists():
        flags.append('same_sender')
    submission.flags = flags
    submission.isLikelySpam = bool(SPAM_FLAGS & set(flags))
    submission.duplicateOf = find_duplicate(submission, hashes)
    submission.save(update_fields=['textKey', 'flags', 'isLikelySpam', 'duplicateOf'])
