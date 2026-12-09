import PocketBase from 'pocketbase'
import type {
  RoleUtilisateur,
  StatutPasserelleVGP,
  UtilisateurSession,
} from '../types/reunions'

/**
 * Client PocketBase officiel pour l'application GT Logistics — Réunions & Pilotage.
 * Aligné sur le socle VGP (instance dédiée sur serveur interne Dell / CasaOS / Proxmox).
 */
const URL_POCKETBASE =
  (import.meta.env.VITE_POCKETBASE_URL as string | undefined) ||
  (import.meta.env.PROD ? window.location.origin : '')

export const pocketbaseActif = Boolean(URL_POCKETBASE && URL_POCKETBASE.trim().length > 0)

export const pb = pocketbaseActif ? new PocketBase(URL_POCKETBASE) : null
if (pb) {
  // Évite l'annulation automatique des requêtes parallèles lors des changements rapides d'onglet
  pb.autoCancellation(false)
}

/** Restaure automatiquement la session PocketBase au rechargement de page (F5) */
export function restaurerSessionPocketBase(siteIdFallback: string): UtilisateurSession | null {
  if (!pb || !pb.authStore.isValid || !pb.authStore.record) return null
  const record = pb.authStore.record
  const estSuperAdmin = record.collectionName === '_superusers'
  return {
    id: record.id,
    nom: estSuperAdmin ? 'Super Admin GT' : (record.name as string) || (record.email as string) || 'Utilisateur GT',
    email: (record.email as string) || '',
    fournisseurSSO: 'PocketBase',
    siteId: estSuperAdmin ? siteIdFallback : (record.siteId as string) || siteIdFallback,
    role: estSuperAdmin ? 'Super Admin' : (record.role as RoleUtilisateur) || "Chef d'équipe",
    collaborateurId: (record.collaborateurId as string) || null,
  }
}

/** Optionnel : client lecture seule vers l'instance PocketBase VGP (Passerelle conformité parc) */
const URL_PASSERELLE_VGP = import.meta.env.VITE_VGP_POCKETBASE_URL as string | undefined
export const passerelleVgpActive = Boolean(URL_PASSERELLE_VGP && URL_PASSERELLE_VGP.trim().length > 0)

/** Authentification OAuth2 réelle via Microsoft Entra ID ou Google */
export async function connecterOAuthPocketBase(
  fournisseur: 'Microsoft' | 'Google',
  siteIdFallback: string,
): Promise<UtilisateurSession | null> {
  if (!pb) return null
  const providerId = fournisseur === 'Microsoft' ? 'microsoft' : 'google'
  const authData = await pb.collection('users').authWithOAuth2({ provider: providerId })
  const record = authData.record

  return {
    id: record.id,
    nom: (record.name as string) || (record.email as string) || 'Utilisateur GT',
    email: (record.email as string) || '',
    fournisseurSSO: fournisseur,
    siteId: (record.siteId as string) || siteIdFallback,
    role: (record.role as RoleUtilisateur) || "Chef d'équipe",
    collaborateurId: (record.collaborateurId as string) || null,
  }
}

/**
 * Authentification par email / mot de passe sur PocketBase :
 * 1. Essaie `_superusers` (Super Admin PocketBase)
 * 2. Puis `users` (utilisateurs de site)
 */
export async function connecterEmailPocketBase(
  email: string,
  motDePasse: string,
  siteIdFallback: string,
): Promise<UtilisateurSession | null> {
  if (!pb) return null
  const emailPropre = email.trim()

  try {
    const authSuper = await pb
      .collection('_superusers')
      .authWithPassword(emailPropre, motDePasse)
    return {
      id: authSuper.record.id,
      nom: 'Super Admin GT',
      email: (authSuper.record.email as string) || emailPropre,
      fournisseurSSO: 'PocketBase',
      siteId: siteIdFallback,
      role: 'Super Admin',
      collaborateurId: null,
    }
  } catch {
    // Pas un superuser : on vérifie dans `users`
  }

  const authData = await pb.collection('users').authWithPassword(emailPropre, motDePasse)
  const record = authData.record

  return {
    id: record.id,
    nom: (record.name as string) || (record.email as string) || 'Utilisateur GT',
    email: (record.email as string) || emailPropre,
    fournisseurSSO: 'PocketBase',
    siteId: (record.siteId as string) || siteIdFallback,
    role: (record.role as RoleUtilisateur) || "Chef d'équipe",
    collaborateurId: (record.collaborateurId as string) || null,
  }
}

/** Déconnecte proprement la session PocketBase */
export function deconnecterPocketBase(): void {
  pb?.authStore.clear()
}

/**
 * Passerelle lecture seule vers l'app VGP :
 * Permet d'afficher dans le Point 15 / Com 30 si le parc matériel du site est à jour.
 */
export async function chargerStatutPasserelleVGP(_siteId: string): Promise<StatutPasserelleVGP> {
  if (!passerelleVgpActive || !URL_PASSERELLE_VGP) {
    return {
      connecte: false,
      totalEquipements: 0,
      conformes: 0,
      aPrevoir: 0,
      expires: 0,
      derniereMaj: null,
    }
  }

  try {
    const res = await fetch(`${URL_PASSERELLE_VGP}/api/health`)
    if (!res.ok) throw new Error('Passerelle VGP indisponible')
    return {
      connecte: true,
      totalEquipements: 0,
      conformes: 0,
      aPrevoir: 0,
      expires: 0,
      derniereMaj: new Date().toISOString(),
    }
  } catch {
    return {
      connecte: false,
      totalEquipements: 0,
      conformes: 0,
      aPrevoir: 0,
      expires: 0,
      derniereMaj: null,
    }
  }
}
