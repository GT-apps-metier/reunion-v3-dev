import { pb, pocketbaseActif } from './clientPocketBase'

/**
 * Configuration opérationnelle propre à chaque site GT Logistics,
 * persistée en base PocketBase (collection `site_settings`) :
 * - Bandes horaires / shifts actifs sur le site
 * - Règle de modulation / banque d'heures
 * - Seuil d'alerte d'absence (%)
 * - Fermetures du site hébergeur / client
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

export interface FermetureSite {
  id: string
  libelle: string
  dateDebut: string
  dateFin: string
}

export interface ConfigCompleteSite {
  seuilAbsencePct: number
  bandes: BandeHoraireSite[]
  modulation: RegleModulationSite
  fermetures: FermetureSite[]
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

export const CONFIG_SITE_DEFAUT: ConfigCompleteSite = {
  seuilAbsencePct: 20,
  bandes: BANDES_DEFAUT,
  modulation: MODULATION_DEFAUT,
  fermetures: [],
}

/** Charge la configuration opérationnelle du site depuis PocketBase (`site_settings`) */
export async function chargerConfigSite(siteId: string): Promise<ConfigCompleteSite> {
  if (!pocketbaseActif || !pb) return CONFIG_SITE_DEFAUT
  try {
    const filtre = `siteId = "${siteId.replace(/"/g, '')}"`
    const liste = await pb.collection('parametres_site').getFullList({ filter: filtre })
    if (liste.length === 0) return CONFIG_SITE_DEFAUT
    const rec = liste[0]
    return {
      seuilAbsencePct:
        typeof rec.seuilAbsencePct === 'number' && rec.seuilAbsencePct >= 5
          ? rec.seuilAbsencePct
          : 20,
      bandes:
        Array.isArray(rec.bandes) && rec.bandes.length > 0
          ? (rec.bandes as BandeHoraireSite[])
          : BANDES_DEFAUT,
      modulation:
        rec.modulation && typeof rec.modulation === 'object'
          ? { ...MODULATION_DEFAUT, ...(rec.modulation as Partial<RegleModulationSite>) }
          : MODULATION_DEFAUT,
      fermetures: Array.isArray(rec.fermetures) ? (rec.fermetures as FermetureSite[]) : [],
    }
  } catch {
    return CONFIG_SITE_DEFAUT
  }
}

/** Enregistre la configuration opérationnelle du site en base PocketBase (`site_settings`) */
export async function enregistrerConfigSite(
  siteId: string,
  config: ConfigCompleteSite,
): Promise<boolean> {
  if (!pocketbaseActif || !pb) return false
  try {
    const filtre = `siteId = "${siteId.replace(/"/g, '')}"`
    const liste = await pb.collection('parametres_site').getFullList({ filter: filtre })
    const payload = {
      siteId,
      seuilAbsencePct: config.seuilAbsencePct,
      bandes: config.bandes,
      modulation: config.modulation,
      fermetures: config.fermetures,
    }
    if (liste.length > 0) {
      await pb.collection('parametres_site').update(liste[0].id, payload)
    } else {
      await pb.collection('parametres_site').create(payload)
    }
    const rec = pb.authStore.record
    void pb
      .collection('journal_audit')
      .create({
        siteId,
        utilisateur: String(rec?.email ?? 'Manager'),
        role: String(rec?.role ?? 'Manager de site'),
        action: 'Mise à jour config site (horaires/seuil/fermetures)',
        cible: `parametres_site:${siteId}`,
        horodatage: new Date().toISOString(),
      })
      .catch(() => {})
    return true
  } catch (err) {
    console.warn('Sauvegarde site_settings PocketBase ignorée (collection non importée ?):', err)
    return false
  }
}

/** Estime le nombre de jours annuels générés par la modulation (base 218 j travaillés / 7h) */
export function estimerJoursModulationAnnuels(minutesParJour: number): number {
  if (minutesParJour <= 0) return 0
  return Math.round(((minutesParJour * 218) / 420) * 10) / 10
}
