-- Patches optionnels pour aligner MySQL avec l'API Keneya
-- Exécuter uniquement si les colonnes/statuts manquent dans votre base.

ALTER TABLE teleconsultation
  ADD COLUMN IF NOT EXISTS lien_session VARCHAR(255) NULL;

-- ALTER TABLE teleconsultation ADD COLUMN lien_session VARCHAR(255) NULL;

CREATE TABLE IF NOT EXISTS etat_sante (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  dossier_medical_id INT UNSIGNED NOT NULL,
  prescription_id INT UNSIGNED NOT NULL,
  etat VARCHAR(20) NOT NULL,
  commentaire TEXT NULL,
  date_declaration DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_etat_dossier (dossier_medical_id),
  KEY idx_etat_prescription (prescription_id),
  CONSTRAINT fk_etat_dossier FOREIGN KEY (dossier_medical_id)
    REFERENCES dossier_medical(id) ON DELETE CASCADE,
  CONSTRAINT fk_etat_prescription FOREIGN KEY (prescription_id)
    REFERENCES prescription(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Si la table existe déjà sans prescription_id :
-- ALTER TABLE etat_sante ADD COLUMN prescription_id INT UNSIGNED NULL AFTER dossier_medical_id;
-- ALTER TABLE etat_sante ADD KEY idx_etat_prescription (prescription_id);
-- ALTER TABLE etat_sante ADD CONSTRAINT fk_etat_prescription FOREIGN KEY (prescription_id) REFERENCES prescription(id) ON DELETE CASCADE;
-- ALTER TABLE etat_sante MODIFY prescription_id INT UNSIGNED NOT NULL;

-- Validation inscription centre (responsable)
-- ALTER TABLE centre_sante ADD COLUMN responsable_id INT NULL;
-- ALTER TABLE centre_sante ADD COLUMN document_validite VARCHAR(500) NULL;
-- ALTER TABLE centre_sante ADD COLUMN statut_validation VARCHAR(20) NOT NULL DEFAULT 'VALIDE';
-- ALTER TABLE centre_sante ADD COLUMN motif_rejet TEXT NULL;
-- ALTER TABLE centre_sante ADD COLUMN date_demande DATETIME NULL;

-- Messages téléconsultation (texte, audio, vidéo)
-- ALTER TABLE message ADD COLUMN type_message VARCHAR(10) NOT NULL DEFAULT 'TEXTE' AFTER expediteur_id;
-- ALTER TABLE message ADD COLUMN fichier VARCHAR(500) NULL AFTER contenu;
-- Ou : python manage.py patch_message_media