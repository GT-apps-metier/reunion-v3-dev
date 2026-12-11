#!/usr/bin/env bash
# Sauvegarde légère à 2 slots tournants pour PocketBase (GT Logistics — Réunions & Pilotage)
# Conserve toujours exactement 2 sauvegardes (slot-1 = dernière, slot-2 = précédente)
# afin d'éviter toute saturation disque tout en protégeant contre une corruption.
#
# Utilisation (cron sur Dell / M720s, ex. tous les soirs à 03h00) :
#   0 3 * * * /DATA/AppData/gt-reunions-pocketbase/backup-2slots.sh

set -euo pipefail

PB_DATA_DIR="${1:-/DATA/AppData/gt-reunions-pocketbase/pb_data}"
BACKUP_DIR="${2:-/DATA/AppData/gt-reunions-pocketbase/backups}"
TMP_ARCHIVE="${BACKUP_DIR}/backup-tmp.tar.gz"
SLOT_1="${BACKUP_DIR}/gt-reunions-slot-1.tar.gz"
SLOT_2="${BACKUP_DIR}/gt-reunions-slot-2.tar.gz"

mkdir -p "${BACKUP_DIR}"

if [ ! -f "${PB_DATA_DIR}/data.db" ]; then
  echo "Erreur : ${PB_DATA_DIR}/data.db introuvable." >&2
  exit 1
fi

# 1. Création de l'archive dans un fichier temporaire (atomicité : ne touche pas aux slots existants en cas d'échec)
tar -czf "${TMP_ARCHIVE}" -C "${PB_DATA_DIR}" data.db data.db-wal data.db-shm 2>/dev/null || \
  tar -czf "${TMP_ARCHIVE}" -C "${PB_DATA_DIR}" data.db

# 2. Vérification d'intégrité de l'archive avant rotation
tar -tzf "${TMP_ARCHIVE}" > /dev/null

# 3. Rotation sur 2 slots : slot-1 -> slot-2, puis tmp -> slot-1
[ -f "${SLOT_1}" ] && mv -f "${SLOT_1}" "${SLOT_2}"
mv -f "${TMP_ARCHIVE}" "${SLOT_1}"

echo "Sauvegarde 2-slots OK : $(du -h "${SLOT_1}" | cut -f1) (${SLOT_1})"
