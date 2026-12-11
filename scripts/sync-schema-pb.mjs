/**
 * Synchronise automatiquement les nouvelles collections PocketBase (ex. `site_settings`)
 * sans jamais supprimer ni écraser les données existantes.
 * Lit PB_URL (ou VITE_POCKETBASE_URL), PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD depuis .env.
 */

import fs from 'node:fs'
import path from 'node:path'
import PocketBase from 'pocketbase'

// Charge les variables depuis .env à la racine du projet si présentes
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
  console.error('Il manque PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD dans .env')
  process.exit(1)
}

const pb = new PocketBase(pbUrl)
await pb.collection('_superusers').authWithPassword(email, password)

const schemaPath = path.resolve(process.cwd(), 'pocketbase', 'pb_schema.json')
const collectionsSchema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'))
const existantes = await pb.collections.getFullList()
const nomsExistants = new Set(existantes.map((c) => c.name))

let creees = 0
for (const col of collectionsSchema) {
  if (!nomsExistants.has(col.name)) {
    await pb.collections.create({
      name: col.name,
      type: col.type || 'base',
      fields: col.fields,
      indexes: col.indexes || [],
      listRule: col.listRule,
      viewRule: col.viewRule,
      createRule: col.createRule,
      updateRule: col.updateRule,
      deleteRule: col.deleteRule,
    })
    console.log(`✓ Collection créée : ${col.name}`)
    creees++
  }
}

if (creees === 0) {
  console.log('✓ Schéma PocketBase déjà à jour (aucune nouvelle collection à créer)')
}
