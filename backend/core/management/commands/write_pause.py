from django.core.management.base import BaseCommand, CommandError

from config.write_pause import CLOSED, read_state, write_state


class Command(BaseCommand):
    help = 'Stops saves and forms during a database move: close, test, open or status.'

    def add_arguments(self, parser):
        parser.add_argument('action', choices=['close', 'test', 'open', 'status'])
        parser.add_argument('--emails', nargs='+', default=[], help='Accounts that may use the panels in test mode')
        parser.add_argument('--forms', action='store_true', help='Let everyone send forms in test mode')

    def handle(self, action, emails, forms, **options):
        if action == 'test':
            if not emails:
                raise CommandError('Give the test accounts with --emails.')
            write_state({'mode': 'testing', 'emails': emails, 'forms': forms})
        elif action != 'status':
            write_state(CLOSED if action == 'close' else None)
        self.stdout.write(str(read_state() or 'open'))
