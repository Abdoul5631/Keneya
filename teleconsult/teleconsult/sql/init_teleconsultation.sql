-- =============================================================================
-- Keneya — Recréation complète de la base MySQL `teleconsultation`
-- Aligné sur les modèles Django (managed = False) — noms de tables inchangés
--
-- Usage (MySQL 8+) :
--   mysql -u root -p < sql/init_teleconsultation.sql
--
-- Puis :
--   python manage.py migrate
--   python manage.py init_keneya_data
-- =============================================================================

DROP DATABASE IF EXISTS teleconsultation;
CREATE DATABASE teleconsultation
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE teleconsultation;

SET FOREIGN_KEY_CHECKS = 0;

-- ── 1. Utilisateurs ──────────────────────────────────────────────────────────

CREATE TABLE utilisateur (
  id                INT          NOT NULL AUTO_INCREMENT,
  password          VARCHAR(128) NOT NULL,
  last_login        DATETIME     NULL,
  is_superuser      TINYINT(1)   NOT NULL DEFAULT 0,
  nom               VARCHAR(100) NOT NULL,
  prenom            VARCHAR(100) NOT NULL,
  email             VARCHAR(150) NOT NULL,
  telephone         VARCHAR(20)  NULL,
  pays              VARCHAR(60)  NOT NULL DEFAULT 'Burkina Faso',
  role              VARCHAR(20)  NOT NULL DEFAULT 'PATIENT',
  statut            VARCHAR(10)  NOT NULL DEFAULT 'ACTIF',
  photo             VARCHAR(100) NULL,
  date_creation     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  date_modification DATETIME(6)  NULL ON UPDATE CURRENT_TIMESTAMP(6),
  is_staff          TINYINT(1)   NOT NULL DEFAULT 0,
  is_active         TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_utilisateur_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2. Centres de santé ──────────────────────────────────────────────────────

CREATE TABLE centre_sante (
  id                BIGINT       NOT NULL AUTO_INCREMENT,
  nom               VARCHAR(150) NOT NULL,
  localisation      VARCHAR(255) NOT NULL,
  ville             VARCHAR(100) NOT NULL,
  region            VARCHAR(100) NULL,
  telephone         VARCHAR(20)  NOT NULL,
  email             VARCHAR(150) NULL,
  actif             TINYINT(1)   NOT NULL DEFAULT 1,
  responsable_id    INT          NULL,
  document_validite VARCHAR(500) NULL,
  statut_validation VARCHAR(20)  NOT NULL DEFAULT 'VALIDE',
  motif_rejet       TEXT         NULL,
  date_demande      DATETIME(6)  NULL,
  PRIMARY KEY (id),
  KEY idx_centre_responsable (responsable_id),
  CONSTRAINT fk_centre_responsable
    FOREIGN KEY (responsable_id) REFERENCES utilisateur (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3. Profils patient & professionnel ─────────────────────────────────────

CREATE TABLE patient (
  id              BIGINT      NOT NULL AUTO_INCREMENT,
  utilisateur_id  INT         NOT NULL,
  date_naissance  DATE        NULL,
  sexe            VARCHAR(1)  NULL,
  groupe_sanguin  VARCHAR(3)  NULL,
  ville           VARCHAR(100) NULL,
  secteur         VARCHAR(100) NULL,
  contact_urgence VARCHAR(100) NULL,
  tel_urgence     VARCHAR(20)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_patient_utilisateur (utilisateur_id),
  CONSTRAINT fk_patient_utilisateur
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE professionnel_sante (
  id                 BIGINT         NOT NULL AUTO_INCREMENT,
  utilisateur_id     INT            NOT NULL,
  centre_sante_id    BIGINT         NULL,
  type_professionnel VARCHAR(20)    NOT NULL,
  specialite         VARCHAR(100)   NULL,
  numero_ordre       VARCHAR(50)    NULL,
  tarif_consultation DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  est_disponible     TINYINT(1)     NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_professionnel_utilisateur (utilisateur_id),
  UNIQUE KEY uk_professionnel_numero_ordre (numero_ordre),
  KEY idx_professionnel_centre (centre_sante_id),
  CONSTRAINT fk_professionnel_utilisateur
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE,
  CONSTRAINT fk_professionnel_centre
    FOREIGN KEY (centre_sante_id) REFERENCES centre_sante (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 4. Créneaux & rendez-vous ────────────────────────────────────────────────

CREATE TABLE creneau (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  professionnel_id BIGINT      NOT NULL,
  date_creneau    DATE         NOT NULL,
  heure_debut     TIME         NOT NULL,
  heure_fin       TIME         NOT NULL,
  statut          VARCHAR(15)  NOT NULL DEFAULT 'DISPONIBLE',
  recurrence      VARCHAR(15)  NOT NULL DEFAULT 'AUCUNE',
  note            VARCHAR(255) NULL,
  date_creation   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY idx_creneau_professionnel (professionnel_id),
  KEY idx_creneau_date (date_creneau, heure_debut),
  CONSTRAINT fk_creneau_professionnel
    FOREIGN KEY (professionnel_id) REFERENCES professionnel_sante (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rendez_vous (
  id                  BIGINT       NOT NULL AUTO_INCREMENT,
  patient_id          BIGINT       NOT NULL,
  professionnel_id    BIGINT       NOT NULL,
  creneau_id          BIGINT       NULL,
  motif               TEXT         NOT NULL,
  date_rdv            DATE         NOT NULL,
  heure_rdv           TIME         NOT NULL,
  type_rdv            VARCHAR(20)  NOT NULL,
  statut              VARCHAR(15)  NOT NULL DEFAULT 'CONFIRME',
  priorite            VARCHAR(10)  NOT NULL DEFAULT 'NORMALE',
  notes_professionnel TEXT         NULL,
  date_creation       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  date_modification   DATETIME(6)  NULL ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_rdv_creneau (creneau_id),
  KEY idx_rdv_patient (patient_id),
  KEY idx_rdv_professionnel (professionnel_id),
  CONSTRAINT fk_rdv_patient
    FOREIGN KEY (patient_id) REFERENCES patient (id) ON DELETE CASCADE,
  CONSTRAINT fk_rdv_professionnel
    FOREIGN KEY (professionnel_id) REFERENCES professionnel_sante (id) ON DELETE CASCADE,
  CONSTRAINT fk_rdv_creneau
    FOREIGN KEY (creneau_id) REFERENCES creneau (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 5. Téléconsultation & messages ───────────────────────────────────────────

CREATE TABLE teleconsultation (
  id             BIGINT       NOT NULL AUTO_INCREMENT,
  rendez_vous_id BIGINT       NOT NULL,
  lien_session   VARCHAR(255) NULL,
  statut         VARCHAR(15)  NOT NULL DEFAULT 'PLANIFIEE',
  date_debut     DATETIME(6)  NULL,
  date_fin       DATETIME(6)  NULL,
  duree_minutes  SMALLINT     NULL,
  compte_rendu   TEXT         NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_teleconsultation_rdv (rendez_vous_id),
  CONSTRAINT fk_teleconsultation_rdv
    FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE message (
  id                  BIGINT       NOT NULL AUTO_INCREMENT,
  teleconsultation_id BIGINT       NOT NULL,
  expediteur_id       INT          NOT NULL,
  type_message        VARCHAR(10)  NOT NULL DEFAULT 'TEXTE',
  contenu             LONGTEXT     NOT NULL,
  fichier             VARCHAR(500) NULL,
  date_envoi          DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  lu                  TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_message_teleconsultation (teleconsultation_id),
  KEY idx_message_expediteur (expediteur_id),
  CONSTRAINT fk_message_teleconsultation
    FOREIGN KEY (teleconsultation_id) REFERENCES teleconsultation (id) ON DELETE CASCADE,
  CONSTRAINT fk_message_expediteur
    FOREIGN KEY (expediteur_id) REFERENCES utilisateur (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 6. Dossier médical ───────────────────────────────────────────────────────

CREATE TABLE dossier_medical (
  id                   BIGINT      NOT NULL AUTO_INCREMENT,
  patient_id           BIGINT      NOT NULL,
  groupe_sanguin       VARCHAR(3)  NULL,
  maladies_chroniques  TEXT        NULL,
  antecedents_medicaux TEXT        NULL,
  allergies            TEXT        NULL,
  traitements_en_cours TEXT        NULL,
  date_creation        DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  date_modification    DATETIME(6) NULL ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_dossier_patient (patient_id),
  CONSTRAINT fk_dossier_patient
    FOREIGN KEY (patient_id) REFERENCES patient (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE constante_vitale (
  id                BIGINT         NOT NULL AUTO_INCREMENT,
  dossier_medical_id BIGINT        NOT NULL,
  rendez_vous_id    BIGINT         NULL,
  type_constante    VARCHAR(25)    NOT NULL,
  valeur            DECIMAL(7, 2)  NOT NULL,
  unite             VARCHAR(20)    NOT NULL,
  date_mesure       DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  note              VARCHAR(255)   NULL,
  PRIMARY KEY (id),
  KEY idx_constante_dossier (dossier_medical_id),
  KEY idx_constante_rdv (rendez_vous_id),
  CONSTRAINT fk_constante_dossier
    FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical (id) ON DELETE CASCADE,
  CONSTRAINT fk_constante_rdv
    FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE prescription (
  id                  BIGINT         NOT NULL AUTO_INCREMENT,
  dossier_medical_id  BIGINT         NOT NULL,
  rendez_vous_id      BIGINT         NOT NULL,
  professionnel_id    BIGINT         NOT NULL,
  medicament          VARCHAR(255)   NOT NULL,
  dosage              VARCHAR(100)   NOT NULL,
  frequence           VARCHAR(100)   NOT NULL,
  instructions_prise  TEXT           NULL,
  date_prescription   DATE           NOT NULL DEFAULT (CURDATE()),
  date_fin_traitement DATE           NULL,
  renouvellement      TINYINT(1)     NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_prescription_dossier (dossier_medical_id),
  KEY idx_prescription_rdv (rendez_vous_id),
  KEY idx_prescription_professionnel (professionnel_id),
  CONSTRAINT fk_prescription_dossier
    FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical (id) ON DELETE CASCADE,
  CONSTRAINT fk_prescription_rdv
    FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous (id) ON DELETE CASCADE,
  CONSTRAINT fk_prescription_professionnel
    FOREIGN KEY (professionnel_id) REFERENCES professionnel_sante (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE etat_sante (
  id                 BIGINT      NOT NULL AUTO_INCREMENT,
  dossier_medical_id BIGINT      NOT NULL,
  prescription_id    BIGINT      NOT NULL,
  etat               VARCHAR(20) NOT NULL,
  commentaire        TEXT        NULL,
  date_declaration   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY idx_etat_dossier (dossier_medical_id),
  KEY idx_etat_prescription (prescription_id),
  CONSTRAINT fk_etat_dossier
    FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical (id) ON DELETE CASCADE,
  CONSTRAINT fk_etat_prescription
    FOREIGN KEY (prescription_id) REFERENCES prescription (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 7. Paiements & évaluations ───────────────────────────────────────────────

CREATE TABLE paiement (
  id                    BIGINT         NOT NULL AUTO_INCREMENT,
  rendez_vous_id        BIGINT         NOT NULL,
  montant               DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  date_paiement         DATETIME(6)    NULL,
  statut                VARCHAR(15)    NOT NULL DEFAULT 'EN_ATTENTE',
  mode_paiement         VARCHAR(15)    NOT NULL,
  reference_transaction VARCHAR(100)   NULL,
  date_creation         DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_paiement_rdv (rendez_vous_id),
  CONSTRAINT fk_paiement_rdv
    FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluation (
  id              BIGINT      NOT NULL AUTO_INCREMENT,
  rendez_vous_id  BIGINT      NOT NULL,
  patient_id      BIGINT      NOT NULL,
  note            SMALLINT    NOT NULL,
  commentaire     TEXT        NULL,
  date_evaluation DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_evaluation_rdv (rendez_vous_id),
  KEY idx_evaluation_patient (patient_id),
  CONSTRAINT fk_evaluation_rdv
    FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous (id) ON DELETE CASCADE,
  CONSTRAINT fk_evaluation_patient
    FOREIGN KEY (patient_id) REFERENCES patient (id) ON DELETE CASCADE,
  CONSTRAINT chk_evaluation_note CHECK (note BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 8. Tables Django (PermissionsMixin — utilisateur personnalisé) ───────────
-- Créées ici pour éviter les erreurs ; migrate complète auth_group / auth_permission

CREATE TABLE utilisateur_groups (
  id             BIGINT NOT NULL AUTO_INCREMENT,
  utilisateur_id INT    NOT NULL,
  group_id       INT    NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_utilisateur_groups (utilisateur_id, group_id),
  KEY idx_utilisateur_groups_group (group_id),
  CONSTRAINT fk_utilisateur_groups_user
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE utilisateur_user_permissions (
  id             BIGINT NOT NULL AUTO_INCREMENT,
  utilisateur_id INT    NOT NULL,
  permission_id  INT    NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_utilisateur_permissions (utilisateur_id, permission_id),
  KEY idx_utilisateur_permissions_perm (permission_id),
  CONSTRAINT fk_utilisateur_permissions_user
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateur (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- Tables métier créées (noms identiques aux modèles Django) :
--   utilisateur, centre_sante, patient, professionnel_sante,
--   creneau, rendez_vous, teleconsultation, message,
--   dossier_medical, constante_vitale, prescription, etat_sante,
--   paiement, evaluation
-- =============================================================================
