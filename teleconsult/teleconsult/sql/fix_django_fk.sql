-- Corrige le type de utilisateur.id (UNSIGNED) pour les tables Django (JWT, admin)
USE teleconsultation;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE centre_sante DROP FOREIGN KEY fk_centre_responsable;
ALTER TABLE patient DROP FOREIGN KEY fk_patient_utilisateur;
ALTER TABLE professionnel_sante DROP FOREIGN KEY fk_professionnel_utilisateur;
ALTER TABLE message DROP FOREIGN KEY fk_message_expediteur;
ALTER TABLE utilisateur_groups DROP FOREIGN KEY fk_utilisateur_groups_user;
ALTER TABLE utilisateur_user_permissions DROP FOREIGN KEY fk_utilisateur_permissions_user;

ALTER TABLE utilisateur MODIFY id INT UNSIGNED NOT NULL AUTO_INCREMENT;
ALTER TABLE centre_sante MODIFY responsable_id INT UNSIGNED NULL;
ALTER TABLE patient MODIFY utilisateur_id INT UNSIGNED NOT NULL;
ALTER TABLE professionnel_sante MODIFY utilisateur_id INT UNSIGNED NOT NULL;
ALTER TABLE message MODIFY expediteur_id INT UNSIGNED NOT NULL;
ALTER TABLE utilisateur_groups MODIFY utilisateur_id INT UNSIGNED NOT NULL;
ALTER TABLE utilisateur_user_permissions MODIFY utilisateur_id INT UNSIGNED NOT NULL;

ALTER TABLE centre_sante ADD CONSTRAINT fk_centre_responsable
  FOREIGN KEY (responsable_id) REFERENCES utilisateur (id) ON DELETE SET NULL;
ALTER TABLE patient ADD CONSTRAINT fk_patient_utilisateur
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE;
ALTER TABLE professionnel_sante ADD CONSTRAINT fk_professionnel_utilisateur
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE;
ALTER TABLE message ADD CONSTRAINT fk_message_expediteur
  FOREIGN KEY (expediteur_id) REFERENCES utilisateur (id) ON DELETE CASCADE;
ALTER TABLE utilisateur_groups ADD CONSTRAINT fk_utilisateur_groups_user
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE;
ALTER TABLE utilisateur_user_permissions ADD CONSTRAINT fk_utilisateur_permissions_user
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE;

-- Tables Django partiellement créées
DROP TABLE IF EXISTS token_blacklist_blacklistedtoken;
DROP TABLE IF EXISTS token_blacklist_outstandingtoken;

ALTER TABLE django_admin_log
  ADD CONSTRAINT django_admin_log_user_id_fk
  FOREIGN KEY (user_id) REFERENCES utilisateur (id);

SET FOREIGN_KEY_CHECKS = 1;
