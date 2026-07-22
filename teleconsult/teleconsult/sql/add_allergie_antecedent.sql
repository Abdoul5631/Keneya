-- Migration: Allergie et AntécédentMedical comme tables séparées
-- Aligne le schéma avec le nouveau diagramme de classe

-- 1. Créer la table allergie
CREATE TABLE IF NOT EXISTS allergie (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    nom               VARCHAR(255) NOT NULL,
    dossier_medical_id INT NOT NULL,
    CONSTRAINT fk_allergie_dossier
        FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Créer la table antecedent_medical
CREATE TABLE IF NOT EXISTS antecedent_medical (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    description       TEXT NOT NULL,
    dossier_medical_id INT NOT NULL,
    CONSTRAINT fk_antecedent_dossier
        FOREIGN KEY (dossier_medical_id) REFERENCES dossier_medical(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. (Optionnel) Migrer les données existantes depuis les colonnes texte
--    Décommentez si vous avez des données dans allergies / antecedents_medicaux

-- INSERT INTO allergie (nom, dossier_medical_id)
-- SELECT TRIM(a.valeur), dm.id
-- FROM dossier_medical dm
-- JOIN JSON_TABLE(
--     CONCAT('["', REPLACE(dm.allergies, ',', '","'), '"]'),
--     '$[*]' COLUMNS(valeur VARCHAR(255) PATH '$')
-- ) AS a
-- WHERE dm.allergies IS NOT NULL AND dm.allergies != '';

-- 4. (Optionnel) Supprimer les anciennes colonnes texte après migration validée
-- ALTER TABLE dossier_medical
--     DROP COLUMN allergies,
--     DROP COLUMN antecedents_medicaux;
