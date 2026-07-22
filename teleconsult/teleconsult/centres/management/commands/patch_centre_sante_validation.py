"""Ajoute les colonnes validation centre (document, responsable, statut)."""
from django.core.management.base import BaseCommand
from django.db import connection


COLUMNS = [
    (
        'responsable_id',
        'ALTER TABLE centre_sante ADD COLUMN responsable_id INT NULL AFTER actif',
    ),
    (
        'document_validite',
        'ALTER TABLE centre_sante ADD COLUMN document_validite VARCHAR(500) NULL',
    ),
    (
        'statut_validation',
        "ALTER TABLE centre_sante ADD COLUMN statut_validation VARCHAR(20) NOT NULL DEFAULT 'VALIDE'",
    ),
    (
        'motif_rejet',
        'ALTER TABLE centre_sante ADD COLUMN motif_rejet TEXT NULL',
    ),
    (
        'date_demande',
        'ALTER TABLE centre_sante ADD COLUMN date_demande DATETIME NULL',
    ),
]


def _column_exists(cursor, column):
    cursor.execute(
        'SELECT COUNT(*) FROM information_schema.columns '
        'WHERE table_schema = DATABASE() AND table_name = %s AND column_name = %s',
        ['centre_sante', column],
    )
    return cursor.fetchone()[0] > 0


class Command(BaseCommand):
    help = 'Ajoute les colonnes de validation des centres (inscription responsable).'

    def handle(self, *args, **options):
        with connection.cursor() as cursor:
            for name, sql in COLUMNS:
                if _column_exists(cursor, name):
                    self.stdout.write(f'Colonne {name} déjà présente.')
                    continue
                cursor.execute(sql)
                self.stdout.write(self.style.SUCCESS(f'Colonne {name} ajoutée.'))

        self.stdout.write(self.style.SUCCESS('Schéma centre_sante prêt pour la validation admin.'))
