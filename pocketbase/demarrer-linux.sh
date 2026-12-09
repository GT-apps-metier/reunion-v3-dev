#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
echo "Démarrage de PocketBase — GT Logistics Réunions & Pilotage (port 8091)..."
docker compose up -d
echo "PocketBase actif sur http://127.0.0.1:8091/_/"
