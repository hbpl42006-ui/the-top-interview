import re
from pathlib import Path

import cloudinary
import cloudinary.uploader
from django.core.exceptions import ValidationError

IMAGE_MAX_BYTES = 5 * 1024 * 1024
VIDEO_MAX_BYTES = 20 * 1024 * 1024
IMAGE_TYPES = {"image/jpeg": {".jpg", ".jpeg"}, "image/png": {".png"}, "image/webp": {".webp"}, "image/avif": {".avif"}}


def upload_media_asset(uploaded_file, folder, expected="any"):
    content_type = (uploaded_file.content_type or "").lower()
    suffix = Path(uploaded_file.name or "").suffix.lower()
    if expected != "video" and content_type in IMAGE_TYPES:
        if suffix not in IMAGE_TYPES[content_type]:
            raise ValidationError("The uploaded file extension does not match its image type.")
        if uploaded_file.size > IMAGE_MAX_BYTES:
            raise ValidationError("Images must be 5 MB or smaller.")
        resource_type = "image"
    elif expected != "image" and content_type == "video/mp4" and suffix == ".mp4":
        if uploaded_file.size > VIDEO_MAX_BYTES:
            raise ValidationError("Video must be 20 MB or smaller.")
        resource_type = "video"
    else:
        raise ValidationError("Upload a JPG, JPEG, PNG, WEBP image or MP4 video.")

    return upload_file(uploaded_file, folder, resource_type)


def upload_file(uploaded_file, folder, resource_type):
    """Uploads a file that was already checked and returns its public link."""
    if not cloudinary.config().cloud_name:
        raise ValidationError("Cloudinary uploads are not configured on this server.")
    try:
        uploaded_file.seek(0)
        result = cloudinary.uploader.upload(uploaded_file, folder=f"the-top-interview/{folder}", resource_type=resource_type)
    except Exception as exc:
        raise ValidationError("The creative could not be uploaded. Please try again.") from exc
    secure_url = result.get("secure_url") if result else None
    if not secure_url or not secure_url.startswith("https://"):
        raise ValidationError("Cloudinary did not return a secure creative URL.")
    return secure_url


def upload_image_asset(uploaded_file, folder):
    return upload_media_asset(uploaded_file, folder, expected="image")


def upload_video_asset(uploaded_file, folder):
    return upload_media_asset(uploaded_file, folder, expected="video")


def upload_advertisement_creative(uploaded_file):
    return upload_media_asset(uploaded_file, "advertisements")


def delete_public_file(url):
    """Removes one of our own files from Cloudinary. False when the link is not ours or it could not be removed."""
    match = re.match(r'https://res\.cloudinary\.com/([^/]+)/(image|video)/upload/(?:v\d+/)?(.+)\.\w+$', url)
    if not match or match[1] != cloudinary.config().cloud_name:
        return False
    try:
        result = cloudinary.uploader.destroy(match[3], resource_type=match[2], invalidate=True)
    except Exception:
        return False
    return result.get('result') in ('ok', 'not found')
