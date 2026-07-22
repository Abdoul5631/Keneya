# Keneya

Plateforme de **téléconsultation et suivi de santé** (Burkina Faso) : rendez-vous, dossier médical, paiements, sessions vidéo Jitsi.

## Structure

| Dossier | Description |
|---------|-------------|
| `Frontend/materially-free-react-admin-template/` | Interface React (Vite + MUI) |
| `teleconsult/teleconsult/` | API Django REST + JWT |

## Prérequis

- Node.js 18+ et Yarn (ou npm)
- Python 3.10+
- MySQL 8+ avec la base `teleconsultation` (schéma aligné sur les modèles Django `managed = False`)

## Backend

```bash
cd teleconsult/teleconsult
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Éditer .env (SECRET_KEY, DB_*)
python manage.py runserver
```

API : `http://127.0.0.1:8000/api/`

### Schéma MySQL (complément optionnel)

Si la colonne `lien_session` manque sur `teleconsultation` :

```sql
ALTER TABLE teleconsultation
  ADD COLUMN lien_session VARCHAR(255) NULL AFTER compte_rendu;
```

Voir aussi `teleconsult/teleconsult/schema_patches.sql`.

## Frontend

```bash
cd Frontend/materially-free-react-admin-template
cp .env.example .env
yarn install
yarn start
```

Interface : `http://127.0.0.1:5173/`

Variable `VITE_API_URL` : URL de l’API (défaut `http://127.0.0.1:8000/api`).

## Rôles

- **PATIENT** — RDV, dossier, paiements, téléconsultation
- **PROFESSIONNEL** — créneaux, patients, sessions
- **ADMIN** / **RESPONSABLE** — centres, utilisateurs, professionnels

## Parcours type

1. Inscription / connexion (`/register`, `/login`)
2. Prise de RDV patient (`/patient/rendezvous`)
3. Paiement (`/patient/paiements`)
4. Téléconsultation Jitsi (`/teleconsultation/:id`)
5. Évaluation après consultation terminée

## Analyse détaillée

Voir [ANALYSE.md](ANALYSE.md) pour l’architecture, les routes API, les rôles, le parcours fullstack et la matrice de maturité.

## Variables d’environnement (exemples)

**Backend** (`teleconsult/teleconsult/.env`) :

```
SECRET_KEY=change-me
DEBUG=True
DB_NAME=teleconsultation
DB_USER=root
DB_PASSWORD=
DB_HOST=127.0.0.1
DB_PORT=3306
```

**Frontend** (`Frontend/materially-free-react-admin-template/.env`) :

```
VITE_API_URL=http://127.0.0.1:8000/api
```
