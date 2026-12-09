# GT Logistics — Réunions & Pilotage (Point 15 / Com 30)

Application métier interne dédiée à l'animation opérationnelle d'équipe (**Point 15**, **Com 30**, **Causeries SSE**, **Plans d'actions**, **Congés & Absences** et **Besoins terrain**), construite sur le socle technique commun de la Suite Métier **GT Logistics** (charte officielle, RBAC multi-sites, hébergement souverain PocketBase).

---

## Périmètre Fonctionnel

- **Cockpit Point 15 & Mode Animation TV** : synthèse temps réel (réunions, actions ouvertes/en retard, baromètre humeur, absents du jour, thème SSE de la semaine) + encart passerelle lecture seule vers *GT Flotte & VGP*.
- **Réunions & Comptes-Rendus** : animation sur les **6 thématiques GT** (*Réussites, Blocages, SSE / Sécurité, Améliorations continues, Points sensibles, Relationnel*), prise de notes structurée, création automatique d'actions et impression PDF dédiée (`@media print`).
- **Plan d'actions** : suivi par statut et responsable, détection automatique des retards, barre d'avancement globale et relance rapide (Teams / mail).
- **Rituels & Causeries SSE** : préparation hebdomadaire avec support **PDF projetable**, émargement 1-clic (tous présents par défaut, croisement automatique avec les congés validés) et alerte si l'animateur prévu est absent.
- **Congés & Absences** : calcul automatique des jours ouvrés, détection des conflits d'effectif, vue **Planning mensuel**, et circuit de validation hiérarchique **N+1** (Chef d'équipe / Manager de site).
- **Équipe & Organigramme** : séparation stricte **Actifs / Archives (sortis)**, gestion hybride **Microsoft 365** (intégration des collaborateurs sans licence 365 puis rattachement ultérieur sans perte d'historique) et vue **Organigramme**.
- **Notes pré-réunion, Baromètre humeur & Besoins terrain** : bascule 1-clic Note → Action, alerte managériale humeur, détection de doublons consommables et export liste de commande.
- **Administration Siège & Sécurité** : démarrage sur l'instance **Siège**, gestion multi-sites, matrice RBAC 6 rôles GT, fenêtre profil (`ModalProfil`) et journal d'audit sécurité (`audit_logs`).

---

## Stack Technique

- **Frontend** : React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4, Recharts, Lucide Icons, PWA (`manifest.json` + `sw.js`).
- **Backend & Base de données** : PocketBase (Go + SQLite WAL) en conteneur Docker dédié (`pocketbase/docker-compose.yml`), port `8091`.
- **Qualité** : `oxlint`, `tsc -b`, code-splitting par vue (`React.lazy`).

---

## Démarrage Rapide

### 1. Développement local
```bash
npm install
cp .env.example .env
# Renseigner VITE_POCKETBASE_URL dans .env
npm run dev
```

### 2. Instance PocketBase (Docker)
```bash
cd pocketbase
docker compose up -d
```
Importer ensuite [pocketbase/pb_schema.json](pocketbase/pb_schema.json) depuis l'interface d'administration (`/_/` → *Settings → Import collections*), puis peupler l'instance Siège :
```bash
node scripts/peupler-pocketbase.mjs
```

### 3. Build & Déploiement serveur interne (CasaOS / Dell)
```powershell
npm run deploy
```

---

## Documentation Technique

Consulter [DOSSIER_DSI_SECURITE.md](DOSSIER_DSI_SECURITE.md) pour le détail complet de l'architecture, des règles de sécurité (API Rules & RBAC), de l'interopérabilité SI (Microsoft Entra ID / Graph, SIRH, passerelle VGP) et des procédures de sauvegarde.
