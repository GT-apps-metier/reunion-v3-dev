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

const pb = new PocketBase(process.env.VITE_POCKETBASE_URL || 'http://192.168.1.171:8091')
await pb.collection('_superusers').authWithPassword(process.env.PB_ADMIN_EMAIL, process.env.PB_ADMIN_PASSWORD)

const sites = await pb.collection('sites').getFullList()
console.log('SITES EN BASE:', sites.map((s) => ({ id: s.id, nom: s.nom, code: s.code })))

const users = await pb.collection('users').getFullList()
console.log('USERS EN BASE:', users.map((u) => ({ id: u.id, email: u.email, role: u.role, siteId: u.siteId })))

for (const col of ['collaborateurs', 'reunions', 'actions', 'notes_pre_reunion', 'humeurs', 'conges', 'planning_hebdo', 'consommables', 'parametres_site']) {
  const items = await pb.collection(col).getFullList()
  const counts = {}
  for (const i of items) counts[i.siteId || 'VIDE'] = (counts[i.siteId || 'VIDE'] || 0) + 1
  console.log(col, counts)
}
