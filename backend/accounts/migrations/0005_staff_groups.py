from django.db import migrations

ROLE_GROUPS = {'SUPER_ADMIN': 'Super Admin', 'ADMIN': 'Editor', 'EDITOR': 'Editor', 'REPORTER': 'Reporter'}


def create_groups(apps, schema_editor):
    """Creates the three staff groups and puts every existing staff account in the group of its role."""
    Group = apps.get_model('auth', 'Group')
    User = apps.get_model('accounts', 'User')
    groups = {name: Group.objects.get_or_create(name=name)[0] for name in sorted(set(ROLE_GROUPS.values()))}
    for user in User.objects.filter(role__in=ROLE_GROUPS).only('pk', 'role'):
        user.groups.add(groups[ROLE_GROUPS[user.role]])


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0004_staff_security'),
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    # Going back leaves the groups in place: they do no harm and may be in use.
    operations = [migrations.RunPython(create_groups, migrations.RunPython.noop)]
