/**
 * Script de peuplement initial PocketBase (Réunions GT — Instance Siège).
 *
 * Usage :
 *   PB_URL=http://127.0.0.1:8091 \
 *   PB_ADMIN_EMAIL=admin@gt-logistics.fr \
 *   PB_ADMIN_PASSWORD=xxx \
 *   node scripts/peupler-pocketbase.mjs
 */

import PocketBase from 'pocketbase'

const {
  PB_URL = 'http://127.0.0.1:8091',
  PB_ADMIN_EMAIL,
  PB_ADMIN_PASSWORD,
} = process.env

if (!PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
  console.error('Variables requises : PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD')
  process.exit(1)
}

const pb = new PocketBase(PB_URL)
await pb.collection('_superusers').authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)

// 1. Créer l'instance Siège par défaut si absente
const sitesExistants = await pb.collection('sites').getFullList({ filter: 'code = "SIEGE"' })
if (sitesExistants.length === 0) {
  await pb.collection('sites').create({
    nom: 'GT Logistics — Siège (Instance Groupe)',
    code: 'SIEGE',
    filiale: 'Groupe GT',
    ville: 'Siège',
    actif: true,
  })
  console.log('✓ Instance Siège créée')
} else {
  console.log('• Instance Siège déjà présente')
}

// 2. Jours fériés France 2026
const joursFeries2026 = [
  { date: '2026-01-01', label: "Jour de l'an" },
  { date: '2026-04-06', label: 'Lundi de Pâques' },
  { date: '2026-05-01', label: 'Fête du Travail' },
  { date: '2026-05-08', label: 'Victoire 1945' },
  { date: '2026-05-14', label: 'Ascension' },
  { date: '2026-05-25', label: 'Lundi de Pentecôte' },
  { date: '2026-07-14', label: 'Fête Nationale' },
  { date: '2026-08-15', label: 'Assomption' },
  { date: '2026-11-01', label: 'Toussaint' },
  { date: '2026-11-11', label: 'Armistice 1918' },
  { date: '2026-12-25', label: 'Noël' },
]

let ajoutes = 0
for (const jf of joursFeries2026) {
  const existe = await pb
    .collection('public_holidays')
    .getFullList({ filter: `date = "${jf.date}"` })
  if (existe.length === 0) {
    await pb.collection('public_holidays').create(jf)
    ajoutes++
  }
}
console.log(`✓ Jours fériés 2026 : ${ajoutes} ajouté(s)`)
console.log('✅ Peuplement initial PocketBase terminé.')
