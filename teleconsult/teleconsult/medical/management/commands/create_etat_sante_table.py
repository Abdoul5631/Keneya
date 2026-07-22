"""Crée ou met à jour la table etat_sante (MySQL)."""
from django.core.management.base import BaseCommand
from django.db import connection


CREATE_SQL = """
CREATE TABLE IF NOT EXISTS etat_sante (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  dossier_medical_id INT UNSIGNED NOT NULL,
  prescription_id INT UNSIGNED NOT NULL,
  etat VARCHAR(20) NOT NULL,
  commentaire TEXT NULL,
  date_declaration DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_etat_dossier (dossier_medical_id),
  KEY idx_etat_prescription (prescription_id),
  CONSTRAINT fk_etat_dossier
    FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical (id) ON DELETE CASCADE,
  CONSTRAINT fk_etat_prescription
    FOREIGN KEY (prescription_id) REFERENCES prescription (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""


def _table_exists(cursor):
    cursor.execute(
        "SELECT COUNT(*) FROM information_schema.tables "
        "WHERE table_schema = DATABASE() AND table_name = 'etat_sante'"
    )
    return cursor.fetchone()[0] > 0


def _column_exists(cursor, column):
    cursor.execute(
        "SELECT COUNT(*) FROM information_schema.columns "
        "WHERE table_schema = DATABASE() AND table_name = 'etat_sante' "
        "AND column_name = %s",
        [column],
    )
    return cursor.fetchone()[0] > 0


def _fk_exists(cursor, name):
    cursor.execute(
        "SELECT COUNT(*) FROM information_schema.table_constraints "
        "WHERE table_schema = DATABASE() AND table_name = 'etat_sante' "
        "AND constraint_name = %s AND constraint_type = 'FOREIGN KEY'",
        [name],
    )
    return cursor.fetchone()[0] > 0


class Command(BaseCommand):
    help = "Crée la table etat_sante (ou ajoute prescription_id si manquante)."

    def handle(self, *args, **options):
        with connection.cursor() as cursor:
            if not _table_exists(cursor):
                cursor.execute(CREATE_SQL)
                self.stdout.write(self.style.SUCCESS("Table etat_sante créée."))
                return

            self.stdout.write("Table etat_sante trouvée.")

            if not _column_exists(cursor, "prescription_id"):
                cursor.execute(
                    "ALTER TABLE etat_sante "
                    "ADD COLUMN prescription_id INT UNSIGNED NULL "
                    "AFTER dossier_medical_id"
                )
                self.stdout.write(self.style.SUCCESS("Colonne prescription_id ajoutée."))
            else:
                self.stdout.write("Colonne prescription_id déjà présente.")

            if not _fk_exists(cursor, "fk_etat_prescription"):
                try:
                    cursor.execute(
                        "ALTER TABLE etat_sante "
                        "ADD CONSTRAINT fk_etat_prescription "
                        "FOREIGN KEY (prescription_id) REFERENCES prescription (id) "
                        "ON DELETE CASCADE"
                    )
                    self.stdout.write(self.style.SUCCESS("Clé étrangère prescription ajoutée."))
                except Exception as exc:
                    self.stdout.write(
                        self.style.WARNING(f"FK prescription non ajoutée : {exc}")
                    )

            if not _column_exists(cursor, "prescription_id"):
                return

            # Rendre NOT NULL seulement s'il n'y a pas encore de lignes sans prescription
            cursor.execute(
                "SELECT COUNT(*) FROM etat_sante WHERE prescription_id IS NULL"
            )
            null_count = cursor.fetchone()[0]
            if null_count == 0:
                try:
                    cursor.execute(
                        "ALTER TABLE etat_sante "
                        "MODIFY prescription_id INT UNSIGNED NOT NULL"
                    )
                    self.stdout.write(
                        self.style.SUCCESS("prescription_id est maintenant obligatoire (NOT NULL).")
                    )
                except Exception as exc:
                    self.stdout.write(self.style.WARNING(f"NOT NULL non appliqué : {exc}"))
            else:
                self.stdout.write(
                    self.style.WARNING(
                        f"{null_count} ligne(s) sans prescription_id — "
                        "supprimez-les ou renseignez-les avant NOT NULL."
                    )
                )

        self.stdout.write(self.style.SUCCESS("Schéma etat_sante prêt."))
