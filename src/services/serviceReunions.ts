import { pb, pocketbaseActif } from './clientPocketBase'
import type {
  ActionPilotage,
  Collaborateur,
  DemandeConge,
  DemandeConsommable,
  EntreeAudit,
  HumeurEquipe,
  NotePreReunion,
  PermanenceHebdo,
  Reunion,
  RoleUtilisateur,
  StatutAction,
  StatutConge,
  StatutConsommable,
} from '../types/reunions'

/**
 * Service de données unifié — GT Logistics Réunions & Pilotage.
 * - Mode PocketBase : 100 % lecture/écriture réelles cloisonnées par `siteId`.
 * - Mode local (sans VITE_POCKETBASE_URL) : persistance locale propre par site dans localStorage.
 */

const PREFIXE_LOCAL = 'gt_reunions_v3_'

function lireLocal<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(PREFIXE_LOCAL + cle)
    return brut ? (JSON.parse(brut) as T) : defaut
  } catch {
    return defaut
  }
}

function ecrireLocal<T>(cle: string, valeur: T): void {
  try {
    localStorage.setItem(PREFIXE_LOCAL + cle, JSON.stringify(valeur))
  } catch {
    // Quota localStorage dépassé
  }
}

function nouvelId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export interface DonneesSiteReunions {
  collaborateurs: Collaborateur[]
  reunions: Reunion[]
  actions: ActionPilotage[]
  notes: NotePreReunion[]
  humeurs: HumeurEquipe[]
  conges: DemandeConge[]
  permanences: PermanenceHebdo[]
  consommables: DemandeConsommable[]
  audits: EntreeAudit[]
}

const DONNEES_VIDES: DonneesSiteReunions = {
  collaborateurs: [],
  reunions: [],
  actions: [],
  notes: [],
  humeurs: [],
  conges: [],
  permanences: [],
  consommables: [],
  audits: [],
}

/** Charge toutes les données métier d'un site */
export async function chargerDonneesSite(siteId: string): Promise<DonneesSiteReunions> {
  if (!pocketbaseActif || !pb) {
    return lireLocal<DonneesSiteReunions>(`site_${siteId}`, DONNEES_VIDES)
  }

  const client = pb
  const filtre = `siteId = "${siteId.replace(/"/g, '')}"`

  const listerSure = async (collection: string, sort?: string) => {
    try {
      return await client.collection(collection).getFullList(sort ? { filter: filtre, sort } : { filter: filtre })
    } catch (err) {
      console.warn(`Lecture PocketBase ignorée (${collection}):`, err)
      return []
    }
  }

  const [
    collabsRes,
    reunionsRes,
    actionsRes,
    notesRes,
    humeursRes,
    congesRes,
    permRes,
    consoRes,
  ] = await Promise.all([
    listerSure('collaborateurs', 'name'),
    listerSure('reunions', '-date'),
    listerSure('actions', 'due_date'),
    listerSure('notes_pre_reunion'),
    listerSure('humeurs'),
    listerSure('conges', '-start_date'),
    listerSure('planning_hebdo', '-week_start_date'),
    listerSure('consommables'),
  ])

  let audits: EntreeAudit[] = []
  try {
    const auditsRes = await pb.collection('journal_audit').getFullList({ filter: filtre, sort: '-horodatage' })
    audits = auditsRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      utilisateur: String(r.utilisateur ?? ''),
      role: (r.role as RoleUtilisateur) || "Chef d'équipe",
      action: String(r.action ?? ''),
      cible: String(r.cible ?? ''),
      horodatage: String(r.horodatage ?? r.created ?? ''),
    }))
  } catch {
    // Réservé Super Admin / Direction Siège
  }

  return {
    collaborateurs: collabsRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      nom: String(r.name ?? ''),
      poste: String(r.post ?? ''),
      email: r.email ? String(r.email) : undefined,
      actif: Boolean(r.is_active ?? true),
      statutLicence365: (r.statut_licence_365 as Collaborateur['statutLicence365']) || 'hors_365',
      microsoftObjectId: r.microsoft_object_id ? String(r.microsoft_object_id) : null,
      managerId: r.manager_id ? String(r.manager_id) : null,
      chefEquipeId: r.chef_equipe_id ? String(r.chef_equipe_id) : null,
      derniereSynchro365: r.derniere_synchro_365 ? String(r.derniere_synchro_365) : null,
      created: r.created,
    })),
    reunions: reunionsRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      creeParId: r.created_by_user_id ? String(r.created_by_user_id) : null,
      titre: String(r.title ?? ''),
      format: (r.format as Reunion['format']) || 'point_15',
      description: String(r.description ?? ''),
      date: String(r.date ?? ''),
      participantsIds: Array.isArray(r.colleagues_ids) ? (r.colleagues_ids as string[]) : [],
      reussites: Array.isArray(r.successes) ? (r.successes as string[]) : [],
      blocages: Array.isArray(r.failures) ? (r.failures as string[]) : [],
      pointsSensibles: Array.isArray(r.sensitive_points) ? (r.sensitive_points as string[]) : [],
      pointsRelationnels: Array.isArray(r.relational_points) ? (r.relational_points as string[]) : [],
      sse: Array.isArray(r.sse) ? (r.sse as string[]) : [],
      ameliorations: Array.isArray(r.improvements) ? (r.improvements as string[]) : [],
      created: r.created,
    })),
    actions: actionsRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      reunionId: r.meeting_id ? String(r.meeting_id) : null,
      description: String(r.description ?? ''),
      responsableId: r.assigned_to_colleague_id ? String(r.assigned_to_colleague_id) : null,
      echeance: r.due_date ? String(r.due_date) : null,
      statut: (r.status as StatutAction) || 'pending',
      priorite: 'normale',
      created: r.created,
    })),
    notes: notesRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      auteurId: String(r.user_id ?? ''),
      titre: String(r.title ?? ''),
      contenu: String(r.content ?? ''),
      pourDateReunion: r.for_meeting_date ? String(r.for_meeting_date) : null,
      archivee: Boolean(r.is_archived ?? false),
      created: r.created,
    })),
    humeurs: humeursRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      auteurId: String(r.user_id ?? ''),
      score: Math.min(5, Math.max(1, Number(r.mood_score ?? 3))) as 1 | 2 | 3 | 4 | 5,
      commentaire: String(r.comment ?? ''),
      created: r.created,
    })),
    conges: congesRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      collaborateurId: String(r.colleague_id ?? ''),
      type: (r.leave_type as DemandeConge['type']) || 'conges_payes',
      dateDebut: String(r.start_date ?? ''),
      dateFin: String(r.end_date ?? ''),
      demiJournee: Boolean(r.is_half_day ?? false),
      periodeDemiJournee: (r.half_day_period as DemandeConge['periodeDemiJournee']) ?? null,
      dureeJours: Number(r.duration_days ?? 1),
      motif: String(r.reason ?? ''),
      statut: (r.status as StatutConge) || 'pending',
      motifRefus: r.rejection_reason ? String(r.rejection_reason) : null,
      created: r.created,
    })),
    permanences: permRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      semaineDebut: String(r.week_start_date ?? ''),
      responsableId: r.in_charge_colleague_id ? String(r.in_charge_colleague_id) : null,
      themeSse: String(r.theme_sse ?? ''),
      statutRituel: r.statut_rituel === 'anime' ? 'anime' : 'a_animer',
      absentsIds: Array.isArray(r.absents_ids) ? (r.absents_ids as string[]) : [],
      supportPdf: r.support_pdf ? String(r.support_pdf) : null,
      supportPdfUrl: r.support_pdf ? client.files.getURL(r, String(r.support_pdf)) : null,
      notes: String(r.notes ?? ''),
    })),
    consommables: consoRes.map((r) => ({
      id: r.id,
      siteId: String(r.siteId ?? siteId),
      demandeurId: r.requested_by_colleague_id ? String(r.requested_by_colleague_id) : null,
      article: String(r.item_name ?? ''),
      details: String(r.details ?? ''),
      quantite: Number(r.quantity ?? 1),
      statut: (r.status as StatutConsommable) || 'pending',
      created: r.created,
    })),
    audits,
  }
}

function sauvegarderLocal(siteId: string, mutateur: (d: DonneesSiteReunions) => DonneesSiteReunions): void {
  const actuel = lireLocal<DonneesSiteReunions>(`site_${siteId}`, DONNEES_VIDES)
  ecrireLocal(`site_${siteId}`, mutateur(actuel))
}

/** Journal d'audit sécurité DSI */
export async function enregistrerAudit(entree: Omit<EntreeAudit, 'id' | 'horodatage'>): Promise<void> {
  const horodatage = new Date().toISOString()
  if (pocketbaseActif && pb) {
    try {
      await pb.collection('journal_audit').create({ ...entree, horodatage })
    } catch {
      // Non bloquant
    }
    return
  }
  sauvegarderLocal(entree.siteId, (d) => ({
    ...d,
    audits: [{ ...entree, id: nouvelId(), horodatage }, ...d.audits].slice(0, 200),
  }))
}

export async function creerReunion(
  siteId: string,
  payload: Omit<Reunion, 'id' | 'siteId' | 'created'>,
): Promise<Reunion> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('reunions').create({
      siteId,
      title: payload.titre,
      format: payload.format,
      description: payload.description,
      date: payload.date,
      colleagues_ids: payload.participantsIds,
      successes: payload.reussites,
      failures: payload.blocages,
      sensitive_points: payload.pointsSensibles,
      relational_points: payload.pointsRelationnels,
      sse: payload.sse,
      improvements: payload.ameliorations,
      created_by_user_id: payload.creeParId ?? '',
    })
    return { ...payload, id: rec.id, siteId, created: rec.created }
  }
  const cree: Reunion = { ...payload, id: nouvelId(), siteId, created: new Date().toISOString() }
  sauvegarderLocal(siteId, (d) => ({ ...d, reunions: [cree, ...d.reunions] }))
  return cree
}

export async function creerAction(
  siteId: string,
  payload: Omit<ActionPilotage, 'id' | 'siteId' | 'created'>,
): Promise<ActionPilotage> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('actions').create({
      siteId,
      meeting_id: payload.reunionId ?? '',
      description: payload.description,
      assigned_to_colleague_id: payload.responsableId ?? '',
      due_date: payload.echeance ?? '',
      status: payload.statut,
    })
    return { ...payload, id: rec.id, siteId, created: rec.created }
  }
  const cree: ActionPilotage = { ...payload, id: nouvelId(), siteId, created: new Date().toISOString() }
  sauvegarderLocal(siteId, (d) => ({ ...d, actions: [cree, ...d.actions] }))
  return cree
}

export async function majStatutAction(siteId: string, id: string, statut: StatutAction): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('actions').update(id, { status: statut })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    actions: d.actions.map((a) => (a.id === id ? { ...a, statut } : a)),
  }))
}

export async function creerCollaborateur(
  siteId: string,
  payload: {
    nom: string
    poste: string
    email?: string
    statutLicence365?: Collaborateur['statutLicence365']
    managerId?: string | null
    chefEquipeId?: string | null
  },
): Promise<Collaborateur> {
  const statut365 = payload.statutLicence365 ?? (payload.email ? 'en_attente_365' : 'hors_365')
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('collaborateurs').create({
      siteId,
      name: payload.nom,
      post: payload.poste,
      email: payload.email ?? '',
      is_active: true,
      statut_licence_365: statut365,
      manager_id: payload.managerId ?? '',
      chef_equipe_id: payload.chefEquipeId ?? '',
    })
    return {
      id: rec.id,
      siteId,
      nom: payload.nom,
      poste: payload.poste,
      email: payload.email,
      actif: true,
      statutLicence365: statut365,
      managerId: payload.managerId ?? null,
      chefEquipeId: payload.chefEquipeId ?? null,
      created: rec.created,
    }
  }
  const cree: Collaborateur = {
    id: nouvelId(),
    siteId,
    nom: payload.nom,
    poste: payload.poste,
    email: payload.email,
    actif: true,
    statutLicence365: statut365,
    managerId: payload.managerId ?? null,
    chefEquipeId: payload.chefEquipeId ?? null,
    created: new Date().toISOString(),
  }
  sauvegarderLocal(siteId, (d) => ({ ...d, collaborateurs: [...d.collaborateurs, cree] }))
  return cree
}

/**
 * Rattache un collaborateur créé manuellement ("hors_365" ou "en_attente_365")
 * à son compte Microsoft 365 dès que la licence groupe lui est attribuée,
 * en conservant son historique et en mettant à jour sa hiérarchie.
 */
export async function rattacherCollaborateur365(
  siteId: string,
  id: string,
  payload: {
    email: string
    microsoftObjectId?: string | null
    managerId?: string | null
    chefEquipeId?: string | null
  },
): Promise<void> {
  const horodatage = new Date().toISOString()
  if (pocketbaseActif && pb) {
    await pb.collection('collaborateurs').update(id, {
      email: payload.email,
      statut_licence_365: 'synchronise_365',
      microsoft_object_id: payload.microsoftObjectId ?? '',
      manager_id: payload.managerId ?? '',
      chef_equipe_id: payload.chefEquipeId ?? '',
      derniere_synchro_365: horodatage,
    })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    collaborateurs: d.collaborateurs.map((c) =>
      c.id === id
        ? {
            ...c,
            email: payload.email,
            statutLicence365: 'synchronise_365',
            microsoftObjectId: payload.microsoftObjectId ?? c.microsoftObjectId ?? null,
            managerId: payload.managerId !== undefined ? payload.managerId : c.managerId,
            chefEquipeId: payload.chefEquipeId !== undefined ? payload.chefEquipeId : c.chefEquipeId,
            derniereSynchro365: horodatage,
          }
        : c,
    ),
  }))
}

export async function modifierCollaborateur(
  siteId: string,
  id: string,
  payload: {
    nom: string
    poste: string
    email?: string
    managerId?: string | null
    chefEquipeId?: string | null
  },
): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('collaborateurs').update(id, {
      name: payload.nom,
      post: payload.poste,
      email: payload.email ?? '',
      manager_id: payload.managerId ?? '',
      chef_equipe_id: payload.chefEquipeId ?? '',
    })
    const rec = pb.authStore.record
    void enregistrerAudit({
      siteId,
      utilisateur: String(rec?.email ?? 'Manager'),
      role: (rec?.role as RoleUtilisateur) || 'Manager de site',
      action: 'Modification fiche collaborateur',
      cible: payload.nom,
    })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    collaborateurs: d.collaborateurs.map((c) => (c.id === id ? { ...c, ...payload } : c)),
  }))
}

export async function majRattachementEquipe(
  siteId: string,
  id: string,
  chefEquipeId: string | null,
): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('collaborateurs').update(id, {
      chef_equipe_id: chefEquipeId ?? '',
    })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    collaborateurs: d.collaborateurs.map((c) => (c.id === id ? { ...c, chefEquipeId } : c)),
  }))
}

export async function basculerActifCollaborateur(siteId: string, id: string, actif: boolean): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('collaborateurs').update(id, { is_active: actif })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    collaborateurs: d.collaborateurs.map((c) => (c.id === id ? { ...c, actif } : c)),
  }))
}

export async function creerNote(
  siteId: string,
  payload: { auteurId: string; titre: string; contenu: string; pourDateReunion: string | null },
): Promise<NotePreReunion> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('notes_pre_reunion').create({
      siteId,
      user_id: payload.auteurId,
      title: payload.titre,
      content: payload.contenu,
      for_meeting_date: payload.pourDateReunion ?? '',
      is_archived: false,
    })
    return { ...payload, id: rec.id, siteId, archivee: false, created: rec.created }
  }
  const cree: NotePreReunion = {
    ...payload,
    id: nouvelId(),
    siteId,
    archivee: false,
    created: new Date().toISOString(),
  }
  sauvegarderLocal(siteId, (d) => ({ ...d, notes: [cree, ...d.notes] }))
  return cree
}

export async function modifierNote(
  siteId: string,
  id: string,
  payload: { titre: string; contenu: string; pourDateReunion: string | null },
): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('notes_pre_reunion').update(id, {
      title: payload.titre,
      content: payload.contenu,
      for_meeting_date: payload.pourDateReunion ?? '',
    })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    notes: d.notes.map((n) => (n.id === id ? { ...n, ...payload } : n)),
  }))
}

export async function supprimerNote(siteId: string, id: string): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('notes_pre_reunion').delete(id)
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    notes: d.notes.filter((n) => n.id !== id),
  }))
}

export async function archiverNote(siteId: string, id: string, archivee: boolean): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('notes_pre_reunion').update(id, { is_archived: archivee })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    notes: d.notes.map((n) => (n.id === id ? { ...n, archivee } : n)),
  }))
}

export async function creerHumeur(
  siteId: string,
  payload: { auteurId: string; score: 1 | 2 | 3 | 4 | 5; commentaire: string },
): Promise<HumeurEquipe> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('humeurs').create({
      siteId,
      user_id: payload.auteurId,
      mood_score: payload.score,
      comment: payload.commentaire,
    })
    return { ...payload, id: rec.id, siteId, created: rec.created }
  }
  const cree: HumeurEquipe = { ...payload, id: nouvelId(), siteId, created: new Date().toISOString() }
  sauvegarderLocal(siteId, (d) => ({ ...d, humeurs: [cree, ...d.humeurs] }))
  return cree
}

export async function creerConge(
  siteId: string,
  payload: Omit<DemandeConge, 'id' | 'siteId' | 'statut' | 'created'>,
): Promise<DemandeConge> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('conges').create({
      siteId,
      colleague_id: payload.collaborateurId,
      leave_type: payload.type,
      start_date: payload.dateDebut,
      end_date: payload.dateFin,
      is_half_day: payload.demiJournee,
      half_day_period: payload.periodeDemiJournee ?? '',
      duration_days: payload.dureeJours,
      reason: payload.motif,
      status: 'pending',
    })
    return { ...payload, id: rec.id, siteId, statut: 'pending', created: rec.created }
  }
  const cree: DemandeConge = {
    ...payload,
    id: nouvelId(),
    siteId,
    statut: 'pending',
    created: new Date().toISOString(),
  }
  sauvegarderLocal(siteId, (d) => ({ ...d, conges: [cree, ...d.conges] }))
  return cree
}

export async function majStatutConge(siteId: string, id: string, statut: StatutConge): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('conges').update(id, {
      status: statut,
      approved_at: statut === 'approved' ? new Date().toISOString() : '',
    })
    const rec = pb.authStore.record
    void enregistrerAudit({
      siteId,
      utilisateur: String(rec?.email ?? 'Manager'),
      role: (rec?.role as RoleUtilisateur) || 'Manager de site',
      action: statut === 'approved' ? 'Validation congé' : 'Refus congé',
      cible: `conges:${id}`,
    })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    conges: d.conges.map((c) => (c.id === id ? { ...c, statut } : c)),
  }))
}

export async function creerPermanence(
  siteId: string,
  payload: {
    semaineDebut: string
    responsableId: string | null
    themeSse: string
    notes: string
    fichierPdf?: File | null
  },
): Promise<PermanenceHebdo> {
  if (pocketbaseActif && pb) {
    const fd = new FormData()
    fd.append('siteId', siteId)
    fd.append('week_start_date', payload.semaineDebut)
    fd.append('in_charge_colleague_id', payload.responsableId ?? '')
    fd.append('theme_sse', payload.themeSse)
    fd.append('statut_rituel', 'a_animer')
    fd.append('absents_ids', JSON.stringify([]))
    fd.append('notes', payload.notes)
    if (payload.fichierPdf) fd.append('support_pdf', payload.fichierPdf)

    const rec = await pb.collection('planning_hebdo').create(fd)
    const pdfName = rec.support_pdf ? String(rec.support_pdf) : null
    return {
      id: rec.id,
      siteId,
      semaineDebut: payload.semaineDebut,
      responsableId: payload.responsableId,
      themeSse: payload.themeSse,
      statutRituel: 'a_animer',
      absentsIds: [],
      supportPdf: pdfName,
      supportPdfUrl: pdfName ? pb.files.getURL(rec, pdfName) : null,
      notes: payload.notes,
    }
  }
  const cree: PermanenceHebdo = {
    id: nouvelId(),
    siteId,
    semaineDebut: payload.semaineDebut,
    responsableId: payload.responsableId,
    themeSse: payload.themeSse,
    statutRituel: 'a_animer',
    absentsIds: [],
    supportPdf: payload.fichierPdf?.name ?? null,
    supportPdfUrl: payload.fichierPdf ? URL.createObjectURL(payload.fichierPdf) : null,
    notes: payload.notes,
  }
  sauvegarderLocal(siteId, (d) => ({ ...d, permanences: [cree, ...d.permanences] }))
  return cree
}

export async function majRituelSse(
  siteId: string,
  id: string,
  payload: {
    statutRituel?: 'a_animer' | 'anime'
    absentsIds?: string[]
    fichierPdf?: File | null
  },
): Promise<void> {
  if (pocketbaseActif && pb) {
    const fd = new FormData()
    if (payload.statutRituel) fd.append('statut_rituel', payload.statutRituel)
    if (payload.absentsIds) fd.append('absents_ids', JSON.stringify(payload.absentsIds))
    if (payload.fichierPdf) fd.append('support_pdf', payload.fichierPdf)
    await pb.collection('planning_hebdo').update(id, fd)
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    permanences: d.permanences.map((p) =>
      p.id === id
        ? {
            ...p,
            statutRituel: payload.statutRituel ?? p.statutRituel,
            absentsIds: payload.absentsIds ?? p.absentsIds,
            supportPdf: payload.fichierPdf ? payload.fichierPdf.name : p.supportPdf,
            supportPdfUrl: payload.fichierPdf
              ? URL.createObjectURL(payload.fichierPdf)
              : p.supportPdfUrl,
          }
        : p,
    ),
  }))
}

export async function creerConsommable(
  siteId: string,
  payload: { demandeurId: string | null; article: string; details: string; quantite: number },
): Promise<DemandeConsommable> {
  if (pocketbaseActif && pb) {
    const rec = await pb.collection('consommables').create({
      siteId,
      requested_by_colleague_id: payload.demandeurId ?? '',
      item_name: payload.article,
      details: payload.details,
      quantity: payload.quantite,
      status: 'pending',
    })
    return { ...payload, id: rec.id, siteId, statut: 'pending', created: rec.created }
  }
  const cree: DemandeConsommable = {
    ...payload,
    id: nouvelId(),
    siteId,
    statut: 'pending',
    created: new Date().toISOString(),
  }
  sauvegarderLocal(siteId, (d) => ({ ...d, consommables: [cree, ...d.consommables] }))
  return cree
}

export async function majStatutConsommable(
  siteId: string,
  id: string,
  statut: StatutConsommable,
): Promise<void> {
  if (pocketbaseActif && pb) {
    await pb.collection('consommables').update(id, { status: statut })
    return
  }
  sauvegarderLocal(siteId, (d) => ({
    ...d,
    consommables: d.consommables.map((c) => (c.id === id ? { ...c, statut } : c)),
  }))
}

const COLLECTIONS_TEMPS_REEL = [
  'collaborateurs',
  'reunions',
  'actions',
  'notes_pre_reunion',
  'humeurs',
  'conges',
  'planning_hebdo',
  'consommables',
] as const

/**
 * Active la synchronisation temps réel PocketBase (SSE) pour le site courant.
 * Debounce de 250 ms pour éviter les rafraîchissements multiples lors d'écritures groupées.
 */
export function sabonnerTempsReel(siteId: string, onMaj: () => void): () => void {
  if (!pocketbaseActif || !pb) return () => {}

  const client = pb
  let actif = true
  let timer: ReturnType<typeof setTimeout> | null = null

  const declencher = (e: { record?: Record<string, unknown> }) => {
    if (!actif) return
    const recSite = e.record?.siteId
    if (recSite && String(recSite) !== siteId) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      if (actif) onMaj()
    }, 250)
  }

  for (const col of COLLECTIONS_TEMPS_REEL) {
    client.collection(col).subscribe('*', declencher).catch(() => {
      // Ignore si la collection n'est pas encore créée ou si SSE est indisponible
    })
  }

  return () => {
    actif = false
    if (timer) clearTimeout(timer)
    for (const col of COLLECTIONS_TEMPS_REEL) {
      client.collection(col).unsubscribe('*').catch(() => {})
    }
  }
}
