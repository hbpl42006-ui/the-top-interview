from django.core.files.storage import storages


def private_storage():
    """Raw reader files. This folder is never served by nginx; files leave it only through a signed link."""
    return storages['private']
