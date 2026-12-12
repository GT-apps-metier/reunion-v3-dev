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

const SITE_SOURCE = 'siege-gt'
const SITE_CIBLE = 'site-gt03leti-mxk7k8vx'

const pb = new PocketBase(process.env.VITE_POCKETBASE_URL || 'http://192.168.1.171:8091')
await pb.collection('_superusers').authWithPassword(process.env.PB_ADMIN_EMAIL, process.env.PB_ADMIN_PASSWORD)

const COLLECTIONS = [
  'collaborateurs',
  'reunions',
  'actions',
  'notes_pre_reunion',
  'humeurs',
  'conges',
  'planning_hebdo',
  'consommables',
  'parametres_site',
  'journal_audit',
]

let total = 0
for (const col of COLLECTIONS) {
  const items = await pb.collection(col).getFullList({ filter: `siteId = "${SITE_SOURCE}"` })
  for (const item of items) {
    await pb.collection(col).update(item.id, { siteId: SITE_CIBLE })
  }
  if (items.length > 0) {
    console.log(`✓ ${col} : ${items.length} élément(s) transféré(s) vers ${SITE_CIBLE}`)
    total += items.length
  }
}

console.log(`✓ Migration terminée : ${total} enregistrement(s) basculé(s) sur LETI (${SITE_CIBLE}) !`)
