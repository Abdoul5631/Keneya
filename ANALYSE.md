# Analyse du projet Keneya

Document de référence pour travailler sur la plateforme (état après mise en conformité plan d’implémentation).

---

## 1. Objectif métier

**Keneya** est une plateforme de **téléconsultation et suivi de santé** ciblant le **Burkina Faso** :

- Prise de rendez-vous (présentiel, téléconsultation, urgence)
- Dossier médical, constantes, prescriptions
- Paiements en **FCFA** (Mobile Money, carte, espèces, gratuit)
- Sessions vidéo via **Jitsi Meet** (`meet.jit.si/keneya-…`)
- Administration des **centres de santé** et des **utilisateurs**
- Évaluations post-consultation (notes 1–5)

Contexte local : villes type Bobo-Dioulasso, fuseau `Africa/Ouagadougou`, interface en français.

---

## 2. Architecture technique

```mermaid
flowchart TB
  subgraph fe [Frontend React 19]
    Vite[Vite 6 + MUI 7]
    Router[react-router-dom 7]
    Axios[axios + JWT localStorage]
  end
  subgraph be [Backend teleconsult]
    Django[Django 4.2 + DRF]
    JWT[Simple JWT + blacklist]
    Apps[7 apps métier]
  end
  MySQL[(MySQL teleconsultation)]
  Jitsi[Jitsi Meet externe]
  Vite --> Axios --> Django
  Django --> Apps --> MySQL
  Apps --> Jitsi
```

| Couche | Technologie | Emplacement |
|--------|-------------|-------------|
| UI | React 19, Vite, MUI, template Materially v4 | `Frontend/materially-free-react-admin-template/` |
| API | Django REST, JWT | `teleconsult/teleconsult/` |
| Données | MySQL, modèles `managed = False` | Base existante `teleconsultation` |

---

## 3. Structure du dépôt

```
Keneya/
├── README.md                 # Démarrage rapide
├── ANALYSE.md                # Ce document
├── .gitignore
├── Frontend/
│   └── materially-free-react-admin-template/
│       ├── src/api/          # Clients REST
│       ├── src/views/        # Écrans par rôle
│       ├── src/routes/       # Routage + gardes
│       └── src/context/      # AuthContext, ProtectedRoute, GuestRoute
└── teleconsult/teleconsult/
    ├── manage.py
    ├── requirements.txt
    ├── schema_patches.sql
    ├── teleconsult/settings.py
    └── accounts, centres, appointments, consultations, medical, payments, evaluations
```

---

## 4. Backend — API REST

Préfixe : `/api/`

| Module | Routes principales | Rôle |
|--------|-------------------|------|
| `auth` | register, login, logout, token/refresh, me, professionnels, utilisateurs | Authentification & profils |
| `centres` | liste (public), CRUD admin | Centres de santé |
| `appointments` | créneaux, rdv/prendre, statut | Planning & RDV |
| `consultations` | créer/détail/démarrer/terminer, messages, rdv/:id | Téléconsultation Jitsi |
| `medical` | dossier, constantes, prescriptions | Dossier médical |
| `payments` | initier, valider, mes paiements | Paiements FCFA |
| `evaluations` | créer, par professionnel | Satisfaction patient |

**Utilisateur** : `accounts.Utilisateur` — rôles `PATIENT`, `PROFESSIONNEL`, `ADMIN`, `RESPONSABLE`.

**Point critique** : tous les modèles métier sont **`managed = False`**. Django ne crée pas les tables ; le schéma MySQL doit correspondre aux modèles. Patch SQL optionnel : `schema_patches.sql` (colonne `lien_session` sur `teleconsultation`).

**Téléconsultation** — statuts alignés code / API :

- `PLANIFIEE`, `EN_ATTENTE`, `EN_COURS`, `TERMINEE`, `ANNULEE`
- Champ `lien_session` (URL Jitsi)

**Créneaux** — champs réels : `date_creneau`, `heure_debut`, `heure_fin` (plus `date_debut` / `date_fin`).

**Rendez-vous** — `date_rdv`, `heure_rdv`, `type_rdv` ; pas de `centre_sante` direct sur le modèle (centre via `professionnel.centre_sante`).

---

## 5. Frontend — routes & sécurité

### Gardes

- `AuthProvider` dans `main.jsx`
- `ProtectedRoute` : auth obligatoire + filtre par `roles`
- `GuestRoute` : login/register réservés aux non-connectés
- `HomeRedirect` : `/` → dashboard selon le rôle

### Redirections par rôle (`utils/authRoutes.js`)

| Rôle | Accueil |
|------|---------|
| PATIENT | `/patient/dashboard` |
| PROFESSIONNEL | `/medecin/dashboard` |
| ADMIN | `/admin/dashboard` |
| RESPONSABLE | `/responsable/dashboard` |

### Routes métier (extrait)

| Espace | Chemins |
|--------|---------|
| Patient | `/patient/rendezvous`, `/dossier`, `/paiements`, `/evaluations` |
| Médecin | `/medecin/creneaux`, `/patients`, `/consultations`, `/centre` |
| Admin | `/admin/centres`, `/utilisateurs`, `/professionnels` |
| Responsable | `/responsable/dashboard`, `/centre`, `/professionnels`, `/rendezvous` |
| Commun | `/teleconsultation/:id`, `/profil` |

### API client

- `VITE_API_URL` (défaut `http://127.0.0.1:8000/api`) dans `src/api/axios.js`
- Refresh JWT automatique sur 401

---

## 6. Parcours fullstack (flux cible)

```mermaid
sequenceDiagram
  participant P as Patient
  participant API as Django API
  participant M as Médecin
  participant J as Jitsi

  P->>API: POST /auth/login/
  P->>API: GET centres + professionnels + créneaux
  P->>API: POST /appointments/rdv/prendre/
  P->>API: POST /payments/initier/
  M->>API: POST /consultations/creer/{rdv_id}/
  API-->>M: lien_session
  P->>API: GET /consultations/rdv/{rdv_id}/
  P->>J: Ouvrir lien_session
  M->>API: PUT demarrer / terminer
  P->>API: POST /evaluations/creer/
```

1. **Connexion** → redirection rôle  
2. **RDV** : centre → professionnel (`/auth/professionnels/?centre=`) → créneaux (`/appointments/creneaux/disponibles/{id}/`) → `prendre` avec `type_rdv`  
3. **Paiement** : `POST /payments/initier/`  
4. **Téléconsultation** : le pro crée la session ; le patient joint via `teleconsultation_id` ou `GET /consultations/rdv/{rdv_id}/`  
5. **Évaluation** : RDV `TERMINE` → `POST /evaluations/creer/`

---

## 7. Matrice de maturité

| Zone | État | Notes |
|------|------|-------|
| API Django + JWT | Avancé | Permissions par rôle |
| Alignement modèles MySQL | Dépendant DB | `managed=False`, vérifier DDL |
| Routes protégées frontend | En place | ProtectedRoute + GuestRoute |
| Intégration API vs mocks | Largement fait | Quelques écrans admin/responsable peuvent encore avoir fallbacks locaux |
| `requirements.txt` + README | En place | |
| Docker / CI | Absent | À prévoir |
| Dossier patient / dashboards | Partiel | Certaines pages « en construction » |

---

## 8. Fichiers clés à modifier selon la tâche

| Tâche | Fichiers |
|-------|----------|
| Nouvelle route UI | `src/routes/MainRoutes.jsx`, `src/menu-items/*.js` |
| Nouvel endpoint | `teleconsult/urls.py` + `views.py` de l’app + `src/api/*.js` |
| Auth / rôles | `accounts/models.py`, `accounts/views.py`, `AuthContext.jsx` |
| RDV / créneaux | `appointments/models.py`, `serializers.py`, `views/patient/RendezVous.jsx` |
| Téléconsultation | `consultations/models.py`, `views/teleconsultation/Session.jsx` |
| Config dev | `.env` (backend), `.env` frontend `VITE_API_URL` |

---

## 9. Démarrage local

Voir [README.md](README.md).

Variables backend (`.env`) : `SECRET_KEY`, `DEBUG`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, optionnel `CORS_ALLOWED_ORIGINS`.

Variables frontend : `VITE_API_URL=http://127.0.0.1:8000/api`.

---

## 10. Prochaines étapes recommandées

1. Vérifier la base MySQL réelle (colonnes `lien_session`, tables `paiement`, `evaluation`).
2. Tester le parcours complet avec un patient + un professionnel de test.
3. Compléter les pages encore minimales (`DossierMedical`, dashboards statiques).
4. Initialiser Git et ne pas committer `.env`.
5. Préparer Docker Compose (MySQL + API + frontend) pour l’équipe.

---

*Dernière mise à jour : implémentation plan Keneya (setup, routes, API, schéma téléconsultation, hygiène repo).*
