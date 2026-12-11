/**
 * Renomme en place les collections PocketBase de l'anglais vers le français (sans accents),
 * en conservant 100 % des données existantes.
 */

import fs from 'node:fs'
import path from 'node:path'
import PocketBase from 'pocketbase'

const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath)) {
  for (const ligne of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
}

const pbUrl = process.env.PB_URL || process.env.VITE_POCKETBASE_URL || 'http://192.168.1.171:8091'
const email = process.env.PB_ADMIN_EMAIL
const password = process.env.PB_ADMIN_PASSWORD

if (!email || !password) {
  console.error('Variables requises dans .env : PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD')
  process.exit(1)
}

const MAPPING_FR = {
  colleagues: 'collaborateurs',
  meetings: 'reunions',
  cr_items: 'points_cr',
  agenda_items: 'ordres_du_jour',
  action_items: 'actions',
  pre_meeting_notes: 'notes_pre_reunion',
  team_mood: 'humeurs',
  consumable_requests: 'consommables',
  weekly_schedules: 'planning_hebdo',
  leave_requests: 'conges',
  leave_balances: 'soldes_conges',
  public_holidays: 'jours_feries',
  audit_logs: 'journal_audit',
  site_settings: 'parametres_site',
}

const pb = new PocketBase(pbUrl)
await pb.collection('_superusers').authWithPassword(email, password)

const existantes = await pb.collections.getFullList()
const parNom = new Map(existantes.map((c) => [c.name, c]))

for (const [ancien, nouveau] of Object.entries(MAPPING_FR)) {
  const col = parNom.get(ancien)
  if (!col) {
    if (parNom.has(nouveau)) {
      console.log(`• Déjà en français : ${nouveau}`)
    }
    continue
  }
  await pb.collections.update(col.id, { name: nouveau })
  console.log(`✓ Renommée : ${ancien} -> ${nouveau}`)
}

console.log('✓ Migration des noms de collections en français terminée !')
