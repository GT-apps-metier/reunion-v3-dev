import type { OngletNavigation, RoleUtilisateur } from '../types/reunions'

/**
 * Matrice centrale de contrôle d'accès par rôle (RBAC) — GT Logistics.
 * Identique au socle VGP pour garantir une gouvernance homogène sur toute la suite métier.
 */
export interface PermissionsRole {
  ongletsAutorises: OngletNavigation[]
  peutVoirToutesFiliales: boolean
  peutValiderConges: boolean
  peutAnimerReunion: boolean
  peutGererSites: boolean
  description: string
}

export const PERMISSIONS_PAR_ROLE: Record<RoleUtilisateur, PermissionsRole> = {
  'Super Admin': {
    ongletsAutorises: [
      'tableau_de_bord',
      'reunions',
      'actions',
      'notes',
      'humeur',
      'equipe',
      'conges',
      'planning',
      'consommables',
      'admin_sites',
    ],
    peutVoirToutesFiliales: true,
    peutValiderConges: true,
    peutAnimerReunion: true,
    peutGererSites: true,
    description: 'Administration complète : filiales, sites, réunions, RH et gouvernance.',
  },
  'Direction Siège': {
    ongletsAutorises: [
      'tableau_de_bord',
      'reunions',
      'actions',
      'humeur',
      'equipe',
      'conges',
      'planning',
      'admin_sites',
    ],
    peutVoirToutesFiliales: true,
    peutValiderConges: true,
    peutAnimerReunion: true,
    peutGererSites: true,
    description: 'Vision consolidée multi-sites des indicateurs d’animation et plans d’actions.',
  },
  'Manager de site': {
    ongletsAutorises: [
      'tableau_de_bord',
      'reunions',
      'actions',
      'notes',
      'humeur',
      'equipe',
      'conges',
      'planning',
      'consommables',
    ],
    peutVoirToutesFiliales: false,
    peutValiderConges: true,
    peutAnimerReunion: true,
    peutGererSites: false,
    description: 'Pilotage complet de son établissement : Com 30, actions, congés et planning.',
  },
  'Ingé Sécurité / Méthodes': {
    ongletsAutorises: [
      'tableau_de_bord',
      'reunions',
      'actions',
      'notes',
      'humeur',
      'equipe',
      'consommables',
    ],
    peutVoirToutesFiliales: false,
    peutValiderConges: false,
    peutAnimerReunion: true,
    peutGererSites: false,
    description: 'Animation SSE, suivi des actions méthodes et remontées terrain.',
  },
  "Chef d'équipe": {
    ongletsAutorises: [
      'tableau_de_bord',
      'reunions',
      'actions',
      'notes',
      'humeur',
      'equipe',
      'conges',
      'planning',
      'consommables',
    ],
    peutVoirToutesFiliales: false,
    peutValiderConges: true,
    peutAnimerReunion: true,
    peutGererSites: false,
    description: 'Animation quotidienne Point 15, validation congés équipe N-1, planning et besoins.',
  },
  'Opérateur / Conducteur': {
    ongletsAutorises: ['tableau_de_bord', 'notes', 'humeur', 'conges', 'consommables'],
    peutVoirToutesFiliales: false,
    peutValiderConges: false,
    peutAnimerReunion: false,
    peutGererSites: false,
    description: 'Participation terrain : baromètre humeur, remontées Point 15, congés et consommables.',
  },
}

export function obtenirPermissionsRole(role: RoleUtilisateur): PermissionsRole {
  return PERMISSIONS_PAR_ROLE[role] ?? PERMISSIONS_PAR_ROLE["Chef d'équipe"]
}
