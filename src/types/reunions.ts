/**
 * Types métier stricts — GT Logistics Réunions & Pilotage (Point 15 / Com 30)
 * Aligné sur le socle commun VGP (zéro `any`, multi-sites, RBAC GT).
 */

export type RoleUtilisateur =
  | 'Super Admin'
  | 'Direction Siège'
  | 'Manager de site'
  | 'Ingé Sécurité / Méthodes'
  | "Chef d'équipe"
  | 'Opérateur / Conducteur'

export type OngletNavigation =
  | 'tableau_de_bord'
  | 'reunions'
  | 'actions'
  | 'notes'
  | 'humeur'
  | 'equipe'
  | 'conges'
  | 'planning'
  | 'consommables'
  | 'admin_sites'

export interface Site {
  id: string
  nom: string
  code: string
  filiale: string
  ville: string
  actif: boolean
}

export interface UtilisateurSession {
  id?: string
  nom: string
  email: string
  fournisseurSSO: 'Microsoft' | 'Google' | 'PocketBase' | 'Démo'
  siteId: string
  role: RoleUtilisateur
  collaborateurId?: string | null
}

export type FormatReunion = 'point_15' | 'com_30' | 'point_com' | 'autre'

export type StatutLicence365 = 'synchronise_365' | 'en_attente_365' | 'hors_365'

export interface Collaborateur {
  id: string
  siteId: string
  nom: string
  poste: string
  email?: string
  actif: boolean
  statutLicence365: StatutLicence365
  microsoftObjectId?: string | null
  managerId?: string | null
  chefEquipeId?: string | null
  derniereSynchro365?: string | null
  created?: string
}

export interface Reunion {
  id: string
  siteId: string
  creeParId: string | null
  titre: string
  format: FormatReunion
  description: string
  date: string
  participantsIds: string[]
  reussites: string[]
  blocages: string[]
  pointsSensibles: string[]
  pointsRelationnels: string[]
  sse: string[]
  ameliorations: string[]
  created?: string
}

export type StatutAction = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export interface ActionPilotage {
  id: string
  siteId: string
  reunionId: string | null
  description: string
  responsableId: string | null
  echeance: string | null
  statut: StatutAction
  priorite: 'basse' | 'normale' | 'haute'
  created?: string
}

export interface NotePreReunion {
  id: string
  siteId: string
  auteurId: string
  titre: string
  contenu: string
  pourDateReunion: string | null
  archivee: boolean
  created?: string
}

export interface HumeurEquipe {
  id: string
  siteId: string
  auteurId: string
  score: 1 | 2 | 3 | 4 | 5
  commentaire: string
  created?: string
}

export type TypeConge = 'conges_payes' | 'rtt' | 'maladie' | 'formation' | 'autre'
export type StatutConge = 'pending' | 'approved' | 'rejected'

export interface DemandeConge {
  id: string
  siteId: string
  collaborateurId: string
  type: TypeConge
  dateDebut: string
  dateFin: string
  demiJournee: boolean
  periodeDemiJournee?: 'matin' | 'apres_midi' | null
  dureeJours: number
  motif: string
  statut: StatutConge
  motifRefus?: string | null
  created?: string
}

export interface PermanenceHebdo {
  id: string
  siteId: string
  semaineDebut: string
  responsableId: string | null
  themeSse: string
  statutRituel: 'a_animer' | 'anime'
  absentsIds: string[]
  supportPdf: string | null
  supportPdfUrl?: string | null
  notes: string
}

export type StatutConsommable = 'pending' | 'ordered' | 'delivered'

export interface DemandeConsommable {
  id: string
  siteId: string
  demandeurId: string | null
  article: string
  details: string
  quantite: number
  statut: StatutConsommable
  created?: string
}

export interface EntreeAudit {
  id: string
  siteId: string
  utilisateur: string
  role: RoleUtilisateur
  action: string
  cible: string
  horodatage: string
}

/** Statut lecture seule remonté par la future passerelle vers l'app VGP */
export interface StatutPasserelleVGP {
  connecte: boolean
  totalEquipements: number
  conformes: number
  aPrevoir: number
  expires: number
  derniereMaj: string | null
}
