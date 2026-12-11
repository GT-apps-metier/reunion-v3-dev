# GT Logistics — Réunions & Pilotage (Point 15 / Com 30)

Application métier interne dédiée à l'animation opérationnelle d'équipe (**Point 15**, **Com 30**, **Plans d'actions**, **Notes pré-réunion**, **Congés & Absences**, **Rituels SSE** et **Besoins terrain**), construite sur le socle technique commun de la Suite Métier **GT Logistics** (charte officielle, RBAC multi-sites, temps réel PocketBase, hébergement souverain).

---

## Fonctionnalités clés

### Animation & Pilotage
- **Cockpit Point 15 & Mode Animation TV** : synthèse temps réel (réunions, actions ouvertes/en retard, baromètre humeur, absents du jour, thème SSE de la semaine) + encart passerelle lecture seule vers *GT Flotte & VGP*.
- **Réunions & Comptes-Rendus** : animation sur les **6 thématiques GT** (*Réussites, Blocages, SSE / Sécurité, Améliorations continues, Points sensibles, Relationnel*), prise de notes structurée, création automatique d'actions et impression PDF dédiée (`@media print`).
- **Plan d'actions intelligent** :
  - **KPIs cliquables** (*En retard*, *À faire*, *En cours*, *Soldées*) + barre d'avancement globale.
  - **Double mode Liste ↔ Kanban** (3 colonnes *À faire / En cours / Terminées* avec passage de statut en 1 clic).
  - **Tri automatique par urgence** (retards en premier, puis priorité Haute/Normale/Basse, puis échéance).
  - **Saisie rapide** avec raccourcis d'échéance (*Aujourd'hui*, *Demain*, *+7 jours*), **relance Teams/mail** et **Export Excel (CSV UTF-8)**.
- **Notes pré-réunion** :
  - **Thématiques GT en 1 clic** (*Sécurité / SSE*, *Blocage*, *Amélioration*, *Info équipe*, *Urgent*) + recherche instantanée.
  - **Copie de l'ordre du jour en 1 clic** (formaté pour Teams / mail).
  - **Bascule intelligente Note → Action** avec choix du responsable et de la priorité.

### Équipe, Congés & Terrain
- **Congés & Absences (Logistique in-situ)** :
  - **Seuil d'alerte effectif configurable par site** (10 % à 40 %, défaut 20 %) avec jauge de présence du jour et détection automatique de dépassement à la saisie.
  - **Bandes d'heures / créneaux site** : *Journée complète*, *Matin (05h–13h)*, *Après-midi (13h–21h)*, *Nuit (21h–05h)* ou *Créneau horaire personnalisé*.
  - **Fermetures du site hébergeur / client** : saisie par le manager, alerte automatique lors d'une pose de congés et mise en évidence sur le planning.
  - **Planning mensuel visuel** : navigation rapide, code couleur par type (`CP`, `RTT`, `Formation`, `Maladie`, `En attente`), colonne du jour surlignée et **ligne de synthèse « Absents / jour »** qui passe en rouge dès dépassement du seuil site.
  - Circuit de validation hiérarchique **N+1** et **Export Excel (CSV)**.
- **Équipe & Organigramme** : séparation **Actifs / Archives (sortis)**, gestion hybride **Microsoft 365** et vue **Organigramme**.
- **Rituels & Causeries SSE**, **Baromètre humeur** et **Besoins terrain** : support PDF projetable, émargement 1-clic, alertes managériales et détection de doublons consommables.

### Ergonomie & Temps réel
- **Synchronisation Temps Réel (PocketBase SSE)** : mise à jour instantanée sur tous les écrans ouverts (TV + mobiles) sans rechargement.
- **Navigation latérale moderne** : repliable sur PC (`Ctrl + B` ou bouton dédié), structurée par sections, tiroir mobile animé fluide (GPU) et indicateur de statut temps réel.
- **Alertes automatiques** à la connexion pour les actions en retard et les congés en attente de validation N+1.

---

## Stack Technique

- **Frontend** : React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4, Recharts, Lucide Icons, Sonner, PWA (`manifest.json` + `sw.js`).
- **Backend & Base de données** : PocketBase (Go + SQLite WAL + Realtime SSE) en conteneur Docker dédié ([pocketbase/docker-compose.yml](pocketbase/docker-compose.yml)), port `8091`.
- **Sécurité** : API Rules cloisonnées par `siteId` et rôle RBAC, collection `users` verrouillée (pas d'auto-inscription publique ni d'élévation de rôle), journal d'audit (`audit_logs`).

---

## Démarrage & Déploiement

### 1. Développement local
```bash
npm install
cp .env.example .env
# Renseigner VITE_POCKETBASE_URL (ex. http://192.168.1.171:8091) dans .env
npm run dev
```

### 2. Déploiement sur serveur interne (Dell / CasaOS / futur M720s)
En production, le client PocketBase utilise automatiquement `window.location.origin` (compatible réseau local **et** accès HTTPS via Cloudflare Tunnel).
```powershell
npm run deploy
```

### 3. Sécurité & Sauvegardes PocketBase (2 slots max)
- **Script tout-en-un** (verrouillage `users` + auto-backup quotidien à 03h00 sur 2 sauvegardes max) :
  ```powershell
  $env:PB_URL="http://192.168.1.171:8091"
  $env:PB_ADMIN_EMAIL="admin@gt-logistics.fr"
  $env:PB_ADMIN_PASSWORD="xxx"
  node scripts/securiser-et-backup-pb.mjs
  ```
- **Script Linux / cron (2 slots tournants)** : [pocketbase/backup-2slots.sh](pocketbase/backup-2slots.sh).

---

## Documentation complémentaire

Consulter [DOSSIER_DSI_SECURITE.md](DOSSIER_DSI_SECURITE.md) pour l'architecture détaillée, la matrice RBAC, l'interopérabilité Microsoft Entra ID / Graph et les procédures DSI.
