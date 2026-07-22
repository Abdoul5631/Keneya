"""Ajoute type_message et fichier à la table message (MySQL)."""
from django.core.management.base import BaseCommand
from django.db import connection


def _column_exists(cursor, column):
    cursor.execute(
        "SELECT COUNT(*) FROM information_schema.columns "
        "WHERE table_schema = DATABASE() AND table_name = 'message' "
        "AND column_name = %s",
        [column],
    )
    return cursor.fetchone()[0] > 0


class Command(BaseCommand):
    help = "Ajoute les colonnes type_message et fichier à message."

    def handle(self, *args, **options):
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT COUNT(*) FROM information_schema.tables "
                "WHERE table_schema = DATABASE() AND table_name = 'message'"
            )
            if cursor.fetchone()[0] == 0:
                self.stdout.write(self.style.ERROR("Table message introuvable."))
                return

            if not _column_exists(cursor, 'type_message'):
                cursor.execute(
                    "ALTER TABLE message "
                    "ADD COLUMN type_message VARCHAR(10) NOT NULL DEFAULT 'TEXTE' "
                    "AFTER expediteur_id"
                )
                self.stdout.write(self.style.SUCCESS("Colonne type_message ajoutée."))
            else:
                self.stdout.write("Colonne type_message déjà présente.")

            if not _column_exists(cursor, 'fichier'):
                cursor.execute(
                    "ALTER TABLE message "
                    "ADD COLUMN fichier VARCHAR(500) NULL AFTER contenu"
                )
                self.stdout.write(self.style.SUCCESS("Colonne fichier ajoutée."))
            else:
                self.stdout.write("Colonne fichier déjà présente.")

        self.stdout.write(self.style.SUCCESS("Patch message terminé."))
