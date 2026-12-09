import type { Collaborateur } from '../types/reunions'
import { creerCollaborateur, rattacherCollaborateur365 } from './serviceReunions'

/**
 * Utilisateur issu de Microsoft Graph / Entra ID (annuaire groupe 365).
 */
export interface UtilisateurEntra365 {
  objectId: string
  displayName: string
  mail: string
  jobTitle?: string
  managerEmail?: string | null
  chefEquipeEmail?: string | null
}

export interface ResultatSynchro365 {
  crees: number
  rattaches: number
  ignores: number
}

/**
 * Réconcilie les collaborateurs d'un site avec l'annuaire Microsoft 365 :
 * - Si un collaborateur existe déjà en `hors_365` ou `en_attente_365` (match par email ou nom),
 *   sa fiche est mise à jour en `synchronise_365` SANS perdre son historique (réunions, actions, congés)
 *   et sa hiérarchie (Manager / Chef d'équipe) est reliée automatiquement.
 * - S'il n'existe pas encore, il est créé directement comme `synchronise_365`.
 */
export async function reconcilierAnnuaire365(
  siteId: string,
  collaborateursActuels: Collaborateur[],
  annuaire365: UtilisateurEntra365[],
): Promise<ResultatSynchro365> {
  let crees = 0
  let rattaches = 0
  let ignores = 0

  const parEmail = new Map<string, Collaborateur>()
  const parNom = new Map<string, Collaborateur>()
  for (const c of collaborateursActuels) {
    if (c.email) parEmail.set(c.email.trim().toLowerCase(), c)
    parNom.set(c.nom.trim().toLowerCase(), c)
  }

  for (const u of annuaire365) {
    const emailNorm = u.mail.trim().toLowerCase()
    const nomNorm = u.displayName.trim().toLowerCase()
    const existant = parEmail.get(emailNorm) ?? parNom.get(nomNorm)

    const manager = u.managerEmail ? parEmail.get(u.managerEmail.trim().toLowerCase()) : undefined
    const chef = u.chefEquipeEmail ? parEmail.get(u.chefEquipeEmail.trim().toLowerCase()) : undefined

    if (existant) {
      if (existant.statutLicence365 !== 'synchronise_365' || !existant.microsoftObjectId) {
        await rattacherCollaborateur365(siteId, existant.id, {
          email: u.mail,
          microsoftObjectId: u.objectId,
          managerId: manager?.id ?? existant.managerId ?? null,
          chefEquipeId: chef?.id ?? existant.chefEquipeId ?? null,
        })
        rattaches++
      } else {
        ignores++
      }
    } else {
      await creerCollaborateur(siteId, {
        nom: u.displayName,
        poste: u.jobTitle || 'Collaborateur GT',
        email: u.mail,
        statutLicence365: 'synchronise_365',
        managerId: manager?.id ?? null,
        chefEquipeId: chef?.id ?? null,
      })
      crees++
    }
  }

  return { crees, rattaches, ignores }
}
