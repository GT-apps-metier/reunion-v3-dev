/**
 * Configuration opérationnelle propre à chaque site GT Logistics :
 * - Bandes horaires / shifts actifs sur le site (Journée, Matin, Après-midi, Nuit, Coupé, sur-mesure)
 * - Règle de modulation / banque d'heures (ex. +20 min/jour -> ~10 jours de fermeture site/an)
 */

export type CategorieShift = 'journee' | 'matin' | 'apres_midi' | 'nuit' | 'coupe' | 'autre'

export interface BandeHoraireSite {
  id: string
  nom: string
  horaires: string
  categorie: CategorieShift
  estDemiJournee: boolean
  actif: boolean
}

export interface RegleModulationSite {
  actif: boolean
  minutesParJour: number
  joursAnnuels: number
  libelleCompteur: string
}

export interface ConfigHorairesSite {
  bandes: BandeHoraireSite[]
  modulation: RegleModulationSite
}

export const BANDES_DEFAUT: BandeHoraireSite[] = [
  { id: 'journee', nom: 'Journée complète', horaires: '08h00–16h20', categorie: 'journee', estDemiJournee: false, actif: true },
  { id: 'matin', nom: 'Équipe Matin', horaires: '05h00–13h20', categorie: 'matin', estDemiJournee: true, actif: true },
  { id: 'apres_midi', nom: 'Équipe Après-midi', horaires: '13h00–21h20', categorie: 'apres_midi', estDemiJournee: true, actif: true },
  { id: 'nuit', nom: 'Équipe Nuit', horaires: '21h00–05h20', categorie: 'nuit', estDemiJournee: false, actif: true },
  { id: 'coupe', nom: 'Horaire Coupé', horaires: '07h00–11h00 / 15h00–19h00', categorie: 'coupe', estDemiJournee: false, actif: true },
]

export const MODULATION_DEFAUT: RegleModulationSite = {
  actif: true,
  minutesParJour: 20,
  joursAnnuels: 10,
  libelleCompteur: 'Modulation / Fermeture site',
}

function cleConfig(siteId: string): string {
  return `gt_config_horaires_${siteId}`
}

export function lireConfigHorairesSite(siteId: string): ConfigHorairesSite {
  try {
    const brut = localStorage.getItem(cleConfig(siteId))
    if (brut) {
      const parsed = JSON.parse(brut) as Partial<ConfigHorairesSite>
      return {
        bandes: Array.isArray(parsed.bandes) && parsed.bandes.length > 0 ? parsed.bandes : BANDES_DEFAUT,
        modulation: { ...MODULATION_DEFAUT, ...(parsed.modulation ?? {}) },
      }
    }
  } catch {
    // fallback défaut
  }
  return {
    bandes: BANDES_DEFAUT,
    modulation: MODULATION_DEFAUT,
  }
}

export function sauvegarderConfigHorairesSite(siteId: string, config: ConfigHorairesSite): void {
  try {
    localStorage.setItem(cleConfig(siteId), JSON.stringify(config))
  } catch {
    // Ignore quota localStorage
  }
}

/** Estime le nombre de jours annuels générés par la modulation (base 218 j travaillés / 7h) */
export function estimerJoursModulationAnnuels(minutesParJour: number): number {
  if (minutesParJour <= 0) return 0
  return Math.round(((minutesParJour * 218) / 420) * 10) / 10
}
