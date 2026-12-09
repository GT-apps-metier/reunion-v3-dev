/**
 * Script de migration one-shot : Supabase -> PocketBase (Réunions GT)
 *
 * Usage :
 *   SUPABASE_URL=https://xxx.supabase.co \
 *   SUPABASE_KEY=<service_role_ou_anon> \
 *   PB_URL=http://127.0.0.1:8091 \
 *   PB_ADMIN_EMAIL=admin@gt-logistics.fr \
 *   PB_ADMIN_PASSWORD=xxx \
 *   TARGET_SITE_ID=site-bordeaux \
 *   node scripts/migrer-supabase-vers-pocketbase.mjs
 *
 * Note : les tables `vehicles` et `vehicle_inspections` sont volontairement exclues
 * (gérées par l'application dédiée VGP).
 */

import PocketBase from 'pocketbase'

const {
  SUPABASE_URL,
  SUPABASE_KEY,
  PB_URL = 'http://127.0.0.1:8091',
  PB_ADMIN_EMAIL,
  PB_ADMIN_PASSWORD,
  TARGET_SITE_ID = 'site-bordeaux',
} = process.env

if (!SUPABASE_URL || !SUPABASE_KEY || !PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
  console.error('Variables requises : SUPABASE_URL, SUPABASE_KEY, PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD')
  process.exit(1)
}

const pb = new PocketBase(PB_URL)
await pb.collection('_superusers').authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)

async function lireTableSupabase(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  })
  if (!res.ok) throw new Error(`Erreur lecture Supabase ${table}: ${res.status} ${await res.text()}`)
  return res.json()
}

const idMap = {
  colleagues: new Map(),
  meetings: new Map(),
}

async function migrerCollection(table, mapper) {
  const rows = await lireTableSupabase(table)
  let ok = 0
  for (const row of rows) {
    const payload = mapper(row)
    const created = await pb.collection(table).create(payload)
    if (idMap[table]) idMap[table].set(row.id, created.id)
    ok++
  }
  console.log(`✓ ${table} : ${ok}/${rows.length} enregistrements migrés`)
}

// 1. Jours fériés
await migrerCollection('public_holidays', (r) => ({
  legacy_id: r.id,
  date: r.date,
  label: r.label,
}))

// 2. Collègues
await migrerCollection('colleagues', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  name: r.name,
  post: r.post,
  is_active: r.is_active ?? true,
  inactive_since: r.inactive_since ?? '',
  inactive_reason: r.inactive_reason ?? '',
  hire_date: r.hire_date ?? '',
  birth_date: r.birth_date ?? '',
  phone: r.phone ?? '',
  email: r.email ?? '',
  contract_type: r.contract_type ?? '',
  avatar_color: r.avatar_color ?? '',
  notes: r.notes ?? '',
}))

// 3. Réunions
await migrerCollection('meetings', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  title: r.title,
  format: 'point_15',
  description: r.description ?? '',
  date: r.date,
  colleagues_ids: (r.colleagues_ids ?? []).map((id) => idMap.colleagues.get(id) ?? id),
  successes: r.successes ?? [],
  failures: r.failures ?? [],
  sensitive_points: r.sensitive_points ?? [],
  relational_points: r.relational_points ?? [],
  sse: [],
  improvements: [],
  created_by_user_id: r.created_by_user_id ?? '',
}))

// 4. Éléments CR
await migrerCollection('cr_items', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  meeting_id: idMap.meetings.get(r.meeting_id) ?? r.meeting_id,
  category: r.category,
  content: r.content,
  attributed_to: r.attributed_to ? (idMap.colleagues.get(r.attributed_to) ?? r.attributed_to) : '',
  order_index: r.order_index ?? 0,
}))

// 5. Ordre du jour
await migrerCollection('agenda_items', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  meeting_id: idMap.meetings.get(r.meeting_id) ?? r.meeting_id,
  title: r.title,
  description: r.description ?? '',
  estimated_duration_minutes: r.estimated_duration_minutes ?? 0,
  responsible_colleague_id: r.responsible_colleague_id
    ? (idMap.colleagues.get(r.responsible_colleague_id) ?? r.responsible_colleague_id)
    : '',
  order: r.order ?? 0,
  status: r.status ?? 'pending',
  notes: r.notes ?? '',
}))

// 6. Plan d'actions
await migrerCollection('action_items', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  meeting_id: r.meeting_id ? (idMap.meetings.get(r.meeting_id) ?? r.meeting_id) : '',
  description: r.description,
  assigned_to_colleague_id: r.assigned_to_colleague_id
    ? (idMap.colleagues.get(r.assigned_to_colleague_id) ?? r.assigned_to_colleague_id)
    : '',
  due_date: r.due_date ?? '',
  status: r.status ?? 'pending',
}))

// 7. Notes pré-réunion, Humeur, Consommables, Planning, Congés & Soldes
await migrerCollection('pre_meeting_notes', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  user_id: r.user_id ?? '',
  title: r.title,
  content: r.content ?? '',
  for_meeting_date: r.for_meeting_date ?? '',
  is_archived: r.is_archived ?? false,
  tags: r.tags ?? [],
  attachments: r.attachments ?? [],
}))

await migrerCollection('team_mood', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  user_id: r.user_id ?? '',
  mood_score: r.mood_score,
  comment: r.comment ?? '',
}))

await migrerCollection('consumable_requests', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  user_id: r.user_id ?? '',
  item_name: r.item_name,
  details: r.details ?? '',
  quantity: r.quantity ?? 1,
  requested_by_colleague_id: r.requested_by_colleague_id
    ? (idMap.colleagues.get(r.requested_by_colleague_id) ?? r.requested_by_colleague_id)
    : '',
  status: r.status ?? 'pending',
}))

await migrerCollection('weekly_schedules', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  user_id: r.user_id ?? '',
  week_start_date: r.week_start_date,
  in_charge_colleague_id: r.in_charge_colleague_id
    ? (idMap.colleagues.get(r.in_charge_colleague_id) ?? r.in_charge_colleague_id)
    : '',
  notes: r.notes ?? '',
}))

await migrerCollection('leave_balances', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  colleague_id: idMap.colleagues.get(r.colleague_id) ?? r.colleague_id,
  year: r.year,
  cp_total: r.cp_total ?? 0,
  cp_taken: r.cp_taken ?? 0,
  cp_pending: r.cp_pending ?? 0,
  rtt_total: r.rtt_total ?? 0,
  rtt_taken: r.rtt_taken ?? 0,
  css_taken: r.css_taken ?? 0,
  notes: r.notes ?? '',
}))

await migrerCollection('leave_requests', (r) => ({
  siteId: TARGET_SITE_ID,
  legacy_id: r.id,
  colleague_id: idMap.colleagues.get(r.colleague_id) ?? r.colleague_id,
  created_by_user_id: r.created_by_user_id ?? '',
  leave_type: r.leave_type,
  start_date: r.start_date,
  end_date: r.end_date,
  is_half_day: r.is_half_day ?? false,
  half_day_period: r.half_day_period ?? '',
  start_time: r.start_time ?? '',
  end_time: r.end_time ?? '',
  duration_days: r.duration_days ?? 0,
  status: r.status ?? 'pending',
  has_document: r.has_document ?? false,
  document_url: r.document_url ?? '',
  reason: r.reason ?? '',
  rejection_reason: r.rejection_reason ?? '',
  approved_by_user_id: r.approved_by_user_id ?? '',
  approved_at: r.approved_at ?? '',
}))

console.log('✅ Migration Supabase -> PocketBase terminée avec succès.')
