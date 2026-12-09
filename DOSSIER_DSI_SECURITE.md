# Dossier Technique & Sécurité DSI — GT Logistics : Réunions & Pilotage (Point 15 / Com 30)

> **Objet** : Présentation technique, architecture logicielle, sécurité des données et capacité d'intégration au Système d'Information (SI) du Groupe GT Logistics.
> **Positionnement** : Application métier interne dédiée à l'animation opérationnelle (Point 15, Com 30, Causeries SSE, suivi des plans d'actions et absences), construite sur le **même socle technique** que l'application *GT Flotte & VGP*.

---

## 1. Synthèse d'Architecture

L'application repose sur une architecture web légère, souveraine et **100 % hébergeable en interne** (serveur Linux / Docker / Proxmox / VM interne), sans aucune dépendance obligatoire vers des services cloud externes.

```mermaid
flowchart LR
    Navigateur["Navigateurs Clients<br/>(PC, Tablettes, Mobiles)<br/>React 19 + TypeScript strict"] -->|HTTPS / REST JSON| PB["Serveur PocketBase<br/>(Conteneur Docker dédié, port 8091)<br/>Auth · API Rules · Stockage PDF"]
    PB --> SQLite["Base SQLite embarquée<br/>(pb_data/data.db)<br/>Sauvegarde par simple copie"]
    PB -. "OAuth2 / Graph (Optionnel DSI)" .-> M365["Microsoft 365 / Entra ID<br/>(SSO + Organigramme)"]
    PB -. "Lecture seule (Optionnel)" .-> VGP["Instance PocketBase VGP<br/>(Statut conformité parc)"]
    PB -. "Import CSV / API (Optionnel)" .-> SIRH["SIRH Groupe (Talentsoft)<br/>(Congés validés)"]
```

### Stack Technique (Alignée sur le socle *GT Flotte & VGP*)
| Couche | Technologie | Justification DSI |
|---|---|---|
| **Frontend** | React 19, TypeScript (`strict: true`), Vite 6 | Code typé de bout en bout (zéro `any`), bundle léger (~110 Ko gzippé), zéro dépendance propriétaire. |
| **Design System** | Tailwind CSS v4 (Charte GT `#223A66` / `#B82F29`) | Homogénéité visuelle stricte sur l'ensemble des applications métier du groupe. |
| **Qualité & Lint** | `oxlint` + `tsc -b` | Vérification statique rapide à chaque build. |
| **Backend / BDD** | PocketBase (Go + SQLite WAL) | Binaire unique dans un conteneur Docker isolé, très faible empreinte RAM/CPU, sauvegardes triviales. |
| **Stockage Fichiers** | Stockage local PocketBase (`pb_data/storage/`) | Hébergement interne des supports PDF de causeries SSE (max 15 Mo, filtrage MIME `application/pdf`). |

---

## 2. Organisation du Code Source

Le code suit une séparation stricte par responsabilités (`src/`), facilitant la reprise et la maintenance par toute équipe technique :

- **`src/types/reunions.ts`** : Contrats de données TypeScript stricts (Sites, Sessions, Rôles, Collaborateurs, Réunions, Actions, Congés, Rituels SSE, Audits).
- **`src/services/`** (Couche métier & accès données — aucun appel réseau direct dans les vues) :
  - `clientPocketBase.ts` : Initialisation SDK, authentification SSO (Microsoft Entra ID / Email), persistance de session, passerelle lecture seule VGP.
  - `serviceReunions.ts` : Opérations CRUD cloisonnées par `siteId`, gestion des uploads PDF (`FormData`), journalisation d'audit.
  - `permissionsRoles.ts` : Matrice centrale RBAC (contrôle d'accès par rôle).
  - `serviceMicrosoft365.ts` & `serviceMicrosoftGraph.ts` : Connecteur annuaire Entra ID et réconciliation des comptes hybrides (avec ou sans licence 365).
  - `serviceSyntheseReunion.ts` : Moteur de classement structuré des notes de réunion par thématiques (6 axes GT + extraction d'actions et intervenants).
- **`src/composants/`** : Composants d'interface partagés (`EcranConnexionSSO`, `EnTeteSite`, `NavigationLaterale`, `BadgeAlerte`).
- **`src/vues/`** : 10 vues métier découplées (<400 lignes par vue) :
  - `VueTableauDeBord.tsx` (Cockpit d'animation, KPIs, tendances)
  - `VueReunions.tsx` (Point 15 / Com 30, 6 thématiques dont SSE & Améliorations, prise de notes / dictée)
  - `VueActions.tsx` (Plan d'actions, détection des retards, barre d'avancement)
  - `VuePlanning.tsx` (Rituels & Causeries SSE, projection PDF, émargement 1-clic, croisement congés)
  - `VueConges.tsx` (Congés & Absences, calcul jours ouvrés, détection conflits d'effectif, planning mensuel, validation N+1)
  - `VueEquipe.tsx` (Gestion actifs / archives sortis, gestion hybride 365, vue Organigramme)
  - `VueNotes.tsx`, `VueHumeur.tsx`, `VueConsommables.tsx`, `VueAdminSites.tsx` (Multi-sites & Audit).

---

## 3. Sécurité, Gouvernance & Contrôle d'Accès (RBAC)

### Cloisonnement Multi-Sites
- L'instance démarre par défaut sur **`GT Logistics — Siège`**.
- Toutes les collections métier portent un identifiant de site (`siteId`).
- Les règles serveur PocketBase (**API Rules**, définies dans `pocketbase/pb_schema.json`) appliquent systématiquement le filtrage côté serveur :
  - Un utilisateur de site ne peut lire et écrire **que les données de son `siteId`**.
  - Seuls les rôles `Super Admin` et `Direction Siège` disposent d'une vue multi-sites.

### Matrice des 6 Rôles Groupe (Identique à *GT Flotte & VGP*)
| Rôle | Animation Point 15 / SSE | Validation Congés (N+1) | Multi-Sites | Admin & Audit DSI |
|---|---|---|---|---|
| **Super Admin** | Oui | Oui | Oui | Oui |
| **Direction Siège** | Oui | Oui | Oui | Oui (lecture) |
| **Manager de site** | Oui | Oui | Non (son site) | Non |
| **Ingé Sécurité / Méthodes** | Oui | Non | Non (son site) | Non |
| **Chef d'équipe** | Oui | Oui (équipe N-1) | Non (son site) | Non |
| **Opérateur / Conducteur** | Non | Non | Non (son site) | Non |

### Traçabilité & Cycle de Vie Collaborateurs
- **Journal d'audit (`audit_logs`)** : les actions sensibles sont horodatées (utilisateur, rôle, action, cible), en écriture seule (non modifiables ni supprimables par les utilisateurs).
- **Archivage des sortis** : un collaborateur quittant l'entreprise est passé en statut inactif (`Archives / Sortis`) ; il disparaît des formulaires et plannings actifs tout en conservant intact l'historique des réunions, causeries SSE et congés passés.
- **Gestion hybride Microsoft 365** : les nouveaux arrivants sans licence 365 immédiate peuvent être intégrés (`Hors licence 365`) puis rattachés ultérieurement à leur identifiant Entra ID sans perte d'historique.

---

## 4. Interopérabilité SI (Zéro Point Bloquant)

L'application fonctionne **de manière 100 % autonome** dès le premier jour, et dispose de points d'extension propres pour s'intégrer progressivement au SI Groupe :

1. **Microsoft 365 / Entra ID** : authentification SSO OAuth2 native PocketBase + lecture de l'organigramme (`manager` via Microsoft Graph `User.Read.All`) dès création d'un App Registration par la DSI.
2. **SIRH Groupe (ex. Talentsoft / Cegid)** : compatibilité prévue par import CSV ou connecteur API en lecture des absences validées afin d'éliminer toute double saisie.
3. **Passerelle Inter-Apps GT** : connexion lecture seule configurable (`VITE_VGP_POCKETBASE_URL`) vers l'instance *GT Flotte & VGP* pour afficher la conformité du parc lors du Point 15.

---

## 5. Déploiement, Exploitation & Sauvegardes

- **Déploiement** : conteneur Docker dédié (`pocketbase/docker-compose.yml`), servant directement le frontend compilé depuis `pb_public/` (aucun serveur web supplémentaire requis hormis le reverse proxy HTTPS existant type Caddy / Nginx / Traefik).
- **Sauvegardes** : PocketBase intègre un mécanisme natif de sauvegardes planifiées (archives `.zip` de `pb_data/`), facilement réplicables vers un NAS ou un stockage S3 interne.
- **Empreinte matérielle** : < 150 Mo de RAM en fonctionnement nominal pour un site, compatible avec une VM légère ou un mini-PC serveur interne.
