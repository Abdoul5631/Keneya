-- Création de la table etat_sante (déclarations patient liées à une prescription)
-- Base : teleconsultation (voir .env)
-- Exécution : mysql -u root teleconsultation < sql/create_etat_sante.sql

USE teleconsultation;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
