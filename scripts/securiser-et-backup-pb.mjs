/**
 * Applique automatiquement sur PocketBase :
 * 1. Le verrouillage des règles API de la collection `users` (pas d'auto-inscription publique, pas d'auto-élévation de rôle).
 * 2. L'activation des sauvegardes automatiques quotidiennes à 03h00 avec rotation sur 2 sauvegardes max.
 *
 * Usage (PowerShell) :
 *   $env:PB_URL="http://192.168.1.171:8091"
 *   $env:PB_ADMIN_EMAIL="ton-email-admin"
 *   $env:PB_ADMIN_PASSWORD="ton-mot-de-passe-admin"
 *   node scripts/securiser-et-backup-pb.mjs
 */

import PocketBase from 'pocketbase'

const {
  PB_URL = 'http://192.168.1.171:8091',
  PB_ADMIN_EMAIL,
  PB_ADMIN_PASSWORD,
} = process.env

if (!PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
  console.error('Variables requises : PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD')
  process.exit(1)
}

const pb = new PocketBase(PB_URL)
await pb.collection('_superusers').authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)
console.log(`✓ Connecté en Super Admin sur ${PB_URL}`)

// 1. Verrouillage des règles API de la collection `users`
const usersCol = await pb.collections.getOne('users')
await pb.collections.update(usersCol.id, {
  listRule: 'id = @request.auth.id || @request.auth.role = "Super Admin"',
  viewRule: 'id = @request.auth.id || @request.auth.role = "Super Admin"',
  createRule: '@request.auth.role = "Super Admin"',
  updateRule:
    '@request.auth.role = "Super Admin" || (id = @request.auth.id && (@request.body.role:isset = false || @request.body.role = role) && (@request.body.siteId:isset = false || @request.body.siteId = siteId))',
  deleteRule: '@request.auth.role = "Super Admin"',
})
console.log('✓ Collection `users` verrouillée (plus d’auto-inscription ni d’élévation de rôle)')

// 2. Sauvegardes automatiques PocketBase (03h00 chaque nuit, 2 sauvegardes max)
await pb.settings.update({
  backups: {
    cron: '0 3 * * *',
    cronMaxKeep: 2,
  },
})
console.log('✓ Auto-backup PocketBase activé : tous les jours à 03h00, 2 sauvegardes max')
