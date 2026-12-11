import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import {
  BANDES_DEFAUT,
  estimerJoursModulationAnnuels,
  lireConfigHorairesSite,
  sauvegarderConfigHorairesSite,
  type BandeHoraireSite,
  type ConfigHorairesSite,
} from '../services/serviceConfigSite'
import { telechargerCsvExcel } from '../services/serviceExportCsv'
import { creerConge, majStatutConge } from '../services/serviceReunions'
import type { Collaborateur, DemandeConge, TypeConge } from '../types/reunions'

interface VueCongesProps {
  siteId: string
  conges: DemandeConge[]
  collaborateurs: Collaborateur[]
  peutValider: boolean
  onRafraichir: () => Promise<void>
}

const LIBELLES_TYPE: Record<string, { label: string; classe: string }> = {
  conges_payes: { label: 'Congés payés', classe: 'bg-[#223A66]/10 text-[#223A66]' },
  conge_paye_jour_complet: { label: 'Congés payés', classe: 'bg-[#223A66]/10 text-[#223A66]' },
  conge_paye_demi_journee: { label: 'CP (½ j)', classe: 'bg-[#223A66]/10 text-[#223A66]' },
  rtt: { label: 'RTT', classe: 'bg-sky-100 text-sky-800' },
  recuperation_jour_complet: { label: 'Récupération', classe: 'bg-sky-100 text-sky-800' },
  recuperation_demi_journee: { label: 'Récup. (½ j)', classe: 'bg-sky-100 text-sky-800' },
  formation: { label: 'Formation', classe: 'bg-purple-100 text-purple-800' },
  maladie: { label: 'Maladie', classe: 'bg-[#B82F29]/10 text-[#B82F29]' },
  autre: { label: 'Autre', classe: 'bg-slate-100 text-slate-700' },
}

function formaterDateFr(iso: string): string {
  if (!iso) return '—'
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Calcule le nombre de jours ouvrés (lundi-vendredi) entre deux dates incluses */
function calculerJoursOuvres(debutIso: string, finIso: string, demiJournee: boolean): number {
  if (!debutIso || !finIso || finIso < debutIso) return 0
  if (demiJournee && debutIso === finIso) return 0.5
  const cur = new Date(`${debutIso}T00:00:00`)
  const end = new Date(`${finIso}T00:00:00`)
  let jours = 0
  while (cur <= end) {
    const day = cur.getDay()
    if (day !== 0 && day !== 6) jours++
    cur.setDate(cur.getDate() + 1)
  }
  return Math.max(0.5, jours)
}

interface FermetureSite {
  id: string
  libelle: string
  dateDebut: string
  dateFin: string
}

function lireFermeturesSite(siteId: string): FermetureSite[] {
  try {
    const brut = localStorage.getItem(`gt_conges_fermetures_${siteId}`)
    if (brut) {
      const parsed = JSON.parse(brut) as FermetureSite[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

function decalageMois(moisIso: string, delta: number): string {
  const [an, mois] = moisIso.split('-').map(Number)
  const d = new Date(an, mois - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const INITIALES_JOURS = ['D', 'L', 'M', 'M', 'J', 'V', 'S']

function estCongeModulation(motif?: string | null): boolean {
  return Boolean(motif && motif.includes('[Modulation]'))
}

function styleCelluleAbsence(
  type: string,
  statut: string,
  motif?: string | null,
): { bg: string; sigle: string } {
  if (statut === 'pending') return { bg: 'bg-amber-300 text-amber-950 font-bold', sigle: '?' }
  if (estCongeModulation(motif)) return { bg: 'bg-teal-600 text-white font-bold', sigle: 'BH' }
  if (type === 'maladie') return { bg: 'bg-[#B82F29] text-white font-bold', sigle: 'M' }
  if (type === 'formation') return { bg: 'bg-purple-600 text-white font-bold', sigle: 'F' }
  if (type.includes('rtt') || type.includes('recuperation')) {
    return { bg: 'bg-sky-600 text-white font-bold', sigle: 'R' }
  }
  return { bg: 'bg-[#223A66] text-white font-bold', sigle: 'CP' }
}

function lireSeuilSite(siteId: string): number {
  try {
    const val = Number(localStorage.getItem(`gt_conges_seuil_${siteId}`))
    if (val >= 5 && val <= 60) return val
  } catch {
    // ignore
  }
  return 20
}

function ajouterJoursIso(jours: number): string {
  const d = new Date()
  d.setDate(d.getDate() + jours)
  return d.toISOString().slice(0, 10)
}

function semaineProchaineIso(): { debut: string; fin: string } {
  const d = new Date()
  const diff = (8 - d.getDay()) % 7 || 7
  d.setDate(d.getDate() + diff)
  const debut = d.toISOString().slice(0, 10)
  d.setDate(d.getDate() + 4)
  const fin = d.toISOString().slice(0, 10)
  return { debut, fin }
}

export function VueConges({
  siteId,
  conges,
  collaborateurs,
  peutValider,
  onRafraichir,
}: VueCongesProps) {
  const [vue, setVue] = useState<'liste' | 'calendrier'>('liste')
  const [filtreStatut, setFiltreStatut] = useState<'tous' | 'pending' | 'approved' | 'rejected'>('tous')
  const [filtreCollab, setFiltreCollab] = useState<string>('')
  const [moisCalendrier, setMoisCalendrier] = useState(() => new Date().toISOString().slice(0, 7))
  const [seuilPct, setSeuilPct] = useState<number>(() => lireSeuilSite(siteId))
  const [fermetures, setFermetures] = useState<FermetureSite[]>(() => lireFermeturesSite(siteId))
  const [fermetureOuverte, setFermetureOuverte] = useState(false)
  const [fermLibelle, setFermLibelle] = useState('')
  const [fermDebut, setFermDebut] = useState('')
  const [fermFin, setFermFin] = useState('')

  const sauvegarderFermetures = (liste: FermetureSite[]) => {
    setFermetures(liste)
    try {
      localStorage.setItem(`gt_conges_fermetures_${siteId}`, JSON.stringify(liste))
    } catch {
      // ignore
    }
  }

  const ajouterFermeture = (e: FormEvent) => {
    e.preventDefault()
    if (!fermLibelle.trim() || !fermDebut) return
    const nouvelle: FermetureSite = {
      id: `${Date.now()}`,
      libelle: fermLibelle.trim(),
      dateDebut: fermDebut,
      dateFin: fermFin || fermDebut,
    }
    sauvegarderFermetures([...fermetures, nouvelle].sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)))
    setFermLibelle('')
    setFermDebut('')
    setFermFin('')
    toast.success('Fermeture site hébergeur enregistrée')
  }

  const supprimerFermeture = (id: string) => {
    sauvegarderFermetures(fermetures.filter((f) => f.id !== id))
    toast.info('Fermeture supprimée')
  }

  const [configSite, setConfigSite] = useState<ConfigHorairesSite>(() => lireConfigHorairesSite(siteId))
  const [configOuverte, setConfigOuverte] = useState(false)
  const [nouvelleBandeNom, setNouvelleBandeNom] = useState('')
  const [nouvelleBandeHoraires, setNouvelleBandeHoraires] = useState('')
  const [nouvelleBandeDemi, setNouvelleBandeDemi] = useState(false)
  const [editionBandeId, setEditionBandeId] = useState<string | null>(null)
  const [editBandeNom, setEditBandeNom] = useState('')
  const [editBandeHoraires, setEditBandeHoraires] = useState('')
  const [editBandeDemi, setEditBandeDemi] = useState(false)

  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [collaborateurId, setCollaborateurId] = useState('')
  const [type, setType] = useState<TypeConge>('conges_payes')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [bandeHoraireId, setBandeHoraireId] = useState<string>('journee')
  const [heureDebut, setHeureDebut] = useState('08:00')
  const [heureFin, setHeureFin] = useState('12:00')
  const [imputerModulation, setImputerModulation] = useState(false)
  const [motif, setMotif] = useState('')

  const bandesActives = useMemo(
    () => configSite.bandes.filter((b) => b.actif),
    [configSite.bandes],
  )
  const bandeCourante = bandesActives.find((b) => b.id === bandeHoraireId)
  const demiJournee = bandeHoraireId === 'heures' || Boolean(bandeCourante?.estDemiJournee)

  const majConfigSite = (maj: ConfigHorairesSite) => {
    setConfigSite(maj)
    sauvegarderConfigHorairesSite(siteId, maj)
  }

  const ajouterBandeSite = (e: FormEvent) => {
    e.preventDefault()
    if (!nouvelleBandeNom.trim() || !nouvelleBandeHoraires.trim()) return
    const nouvelle: BandeHoraireSite = {
      id: `shift_${Date.now()}`,
      nom: nouvelleBandeNom.trim(),
      horaires: nouvelleBandeHoraires.trim(),
      categorie: 'autre',
      estDemiJournee: nouvelleBandeDemi,
      actif: true,
    }
    majConfigSite({ ...configSite, bandes: [...configSite.bandes, nouvelle] })
    setNouvelleBandeNom('')
    setNouvelleBandeHoraires('')
    setNouvelleBandeDemi(false)
    toast.success(`Bande horaire « ${nouvelle.nom} » ajoutée au site`)
  }

  const anneeCourante = new Date().toISOString().slice(0, 4)
  const joursModulationUtilisesCollab = useMemo(() => {
    if (!collaborateurId) return 0
    return conges
      .filter(
        (c) =>
          c.collaborateurId === collaborateurId &&
          c.statut !== 'rejected' &&
          c.dateDebut.startsWith(anneeCourante) &&
          estCongeModulation(c.motif),
      )
      .reduce(
        (acc, c) => acc + (c.dureeJours || calculerJoursOuvres(c.dateDebut, c.dateFin, c.demiJournee)),
        0,
      )
  }, [conges, collaborateurId, anneeCourante])

  const majSeuilSite = (nouveauSeuil: number) => {
    setSeuilPct(nouveauSeuil)
    try {
      localStorage.setItem(`gt_conges_seuil_${siteId}`, String(nouveauSeuil))
    } catch {
      // ignore
    }
  }

  const aujourdHui = new Date().toISOString().slice(0, 10)
  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])

  const absentsAujourdhui = useMemo(
    () =>
      conges.filter(
        (c) => c.statut === 'approved' && c.dateDebut <= aujourdHui && c.dateFin >= aujourdHui,
      ),
    [conges, aujourdHui],
  )
  const tauxAbsenceJour = actifs.length > 0 ? Math.round((absentsAujourdhui.length / actifs.length) * 100) : 0
  const seuilDepasseJour = tauxAbsenceJour >= seuilPct && absentsAujourdhui.length > 0

  const dureeCalculee = useMemo(
    () => calculerJoursOuvres(dateDebut, dateFin || dateDebut, demiJournee),
    [dateDebut, dateFin, demiJournee],
  )

  /** Intelligence : détecte les collègues déjà absents sur la même période */
  const conflitsSaisie = useMemo(() => {
    if (!dateDebut) return []
    const fin = dateFin || dateDebut
    return conges.filter(
      (c) =>
        c.statut !== 'rejected' &&
        c.collaborateurId !== collaborateurId &&
        c.dateDebut <= fin &&
        c.dateFin >= dateDebut,
    )
  }, [conges, collaborateurId, dateDebut, dateFin])

  const enAttente = conges.filter((c) => c.statut === 'pending').length
  const valides = conges.filter((c) => c.statut === 'approved').length

  const congesFiltres = useMemo(
    () =>
      conges.filter((c) => {
        if (filtreStatut !== 'tous' && c.statut !== filtreStatut) return false
        if (filtreCollab && c.collaborateurId !== filtreCollab) return false
        return true
      }),
    [conges, filtreStatut, filtreCollab],
  )

  const exporterCsv = () => {
    if (congesFiltres.length === 0) {
      toast.info('Aucune absence à exporter dans ce filtre.')
      return
    }
    const statutsFr: Record<string, string> = {
      pending: 'En attente N+1',
      approved: 'Validé',
      rejected: 'Refusé',
    }
    const lignes = congesFiltres.map((c) => {
      const collab = collaborateurs.find((col) => col.id === c.collaborateurId)?.nom ?? 'Collaborateur'
      const libType = LIBELLES_TYPE[c.type]?.label ?? c.type
      const nbJours = calculerJoursOuvres(
        c.dateDebut,
        c.dateFin,
        c.type.includes('demi_journee'),
      )
      return [
        collab,
        libType,
        c.dateDebut,
        c.dateFin,
        nbJours,
        statutsFr[c.statut] ?? c.statut,
        c.motif ?? '',
      ]
    })
    const aujourdHui = new Date().toISOString().slice(0, 10)
    telechargerCsvExcel(
      `conges-absences-gt-${aujourdHui}.csv`,
      ['Collaborateur', 'Type', 'Début', 'Fin', 'Jours ouvrés', 'Statut', 'Motif'],
      lignes,
    )
    toast.success(`Export Excel téléchargé (${congesFiltres.length} absence(s))`)
  }

  const joursDuMois = useMemo(() => {
    const [an, mois] = moisCalendrier.split('-').map(Number)
    const nbJours = new Date(an, mois, 0).getDate()
    return Array.from({ length: nbJours }, (_, i) => {
      const jour = String(i + 1).padStart(2, '0')
      const iso = `${moisCalendrier}-${jour}`
      const dow = new Date(`${iso}T00:00:00`).getDay()
      return {
        jour: i + 1,
        iso,
        initiale: INITIALES_JOURS[dow],
        weekend: dow === 0 || dow === 6,
      }
    })
  }, [moisCalendrier])

  const fermeturesSaisie = useMemo(() => {
    if (!dateDebut) return []
    const fin = dateFin || dateDebut
    return fermetures.filter((f) => f.dateDebut <= fin && f.dateFin >= dateDebut)
  }, [fermetures, dateDebut, dateFin])

  const gererDemande = async (e: FormEvent) => {
    e.preventDefault()
    if (!collaborateurId || !dateDebut) return
    const fin = dateFin || dateDebut
    const prefixeModulation = imputerModulation ? '[Modulation]' : ''
    const prefixeBande =
      bandeHoraireId === 'heures'
        ? `[${heureDebut}-${heureFin}]`
        : bandeCourante && bandeCourante.id !== 'journee'
          ? `[${bandeCourante.nom} ${bandeCourante.horaires}]`
          : ''
    const motifFinal = [prefixeModulation, prefixeBande, motif.trim()].filter(Boolean).join(' ')
    await creerConge(siteId, {
      collaborateurId,
      type: imputerModulation ? 'rtt' : type,
      dateDebut,
      dateFin: fin,
      demiJournee,
      dureeJours: dureeCalculee || 1,
      motif: motifFinal,
    })
    toast.success(
      imputerModulation
        ? `Absence imputée sur ${configSite.modulation.libelleCompteur} (${dureeCalculee || 1} j)`
        : `Demande enregistrée (${dureeCalculee || 1} j ouvré(s))`,
    )
    setDateDebut('')
    setDateFin('')
    setBandeHoraireId('journee')
    setImputerModulation(false)
    setMotif('')
    setFormulaireOuvert(false)
    await onRafraichir()
  }

  const tauxProjeteSaisie =
    actifs.length > 0 ? Math.round(((conflitsSaisie.length + 1) / actifs.length) * 100) : 0
  const seuilDepasseSaisie = tauxProjeteSaisie >= seuilPct

  return (
    <div className="space-y-5">
      {/* En-tête + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Congés &amp; Absences</h1>
          <p className="text-xs text-[#5D6F8F]">
            Détection automatique des conflits d&apos;effectif, calcul des jours ouvrés et planning mensuel
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#D3D8E0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setVue('liste')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                vue === 'liste' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setVue('calendrier')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                vue === 'calendrier' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Planning mensuel
            </button>
          </div>

          {peutValider && (
            <>
              <button
                type="button"
                onClick={() => {
                  setConfigOuverte((v) => !v)
                  setFermetureOuverte(false)
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  configOuverte
                    ? 'border-[#223A66] bg-[#223A66] text-white'
                    : 'border-[#D3D8E0] bg-white text-[#223A66] hover:bg-[#F2F4F7]'
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                Horaires &amp; Modulation
              </button>
              <button
                type="button"
                onClick={() => {
                  setFermetureOuverte((v) => !v)
                  setConfigOuverte(false)
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  fermetureOuverte
                    ? 'border-[#223A66] bg-[#223A66] text-white'
                    : 'border-[#D3D8E0] bg-white text-[#223A66] hover:bg-[#F2F4F7]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Fermetures site ({fermetures.length})
              </button>
            </>
          )}

          <button
            type="button"
            onClick={exporterCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3D8E0] bg-white px-3 py-2 text-xs font-semibold text-[#223A66] hover:bg-[#F2F4F7]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={() => setFormulaireOuvert((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B82F29] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8D001A]"
          >
            <Plus className="h-4 w-4" />
            {formulaireOuvert ? 'Fermer' : 'Poser une absence'}
          </button>
        </div>
      </div>

      {/* KPIs + Seuil d'alerte effectif du site */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`rounded-xl border p-3.5 ${
            seuilDepasseJour
              ? 'border-[#B82F29] bg-[#B82F29]/5'
              : 'border-[#D3D8E0] bg-white'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#5D6F8F]">
            <span>Absents aujourd&apos;hui</span>
            <Users className={`h-4 w-4 ${seuilDepasseJour ? 'text-[#B82F29]' : 'text-[#223A66]'}`} />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <p className={`text-2xl font-bold ${seuilDepasseJour ? 'text-[#B82F29]' : 'text-[#223A66]'}`}>
              {absentsAujourdhui.length}
              <span className="text-xs font-medium text-[#5D6F8F]"> / {actifs.length}</span>
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                seuilDepasseJour
                  ? 'bg-[#B82F29] text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {tauxAbsenceJour}% {seuilDepasseJour ? '· Seuil dépassé' : '· OK'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFiltreStatut(filtreStatut === 'pending' ? 'tous' : 'pending')}
          className={`rounded-xl border p-3.5 text-left transition ${
            filtreStatut === 'pending'
              ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/20'
              : 'border-[#D3D8E0] bg-white hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>En attente N+1</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-700">{enAttente}</p>
        </button>

        <button
          type="button"
          onClick={() => setFiltreStatut(filtreStatut === 'approved' ? 'tous' : 'approved')}
          className={`rounded-xl border p-3.5 text-left transition ${
            filtreStatut === 'approved'
              ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/20'
              : 'border-[#D3D8E0] bg-white hover:border-emerald-500'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Absences validées</span>
            <Check className="h-4 w-4" />
          </div>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{valides}</p>
        </button>

        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#223A66]">
            <span>Seuil d&apos;alerte site</span>
            <ShieldAlert className="h-4 w-4 text-[#B82F29]" />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-xs text-[#5D6F8F]">Alerte dès</span>
            <select
              value={seuilPct}
              onChange={(e) => majSeuilSite(Number(e.target.value))}
              aria-label="Seuil d'alerte d'absence du site"
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2 py-1 text-xs font-bold text-[#223A66]"
            >
              {[10, 15, 20, 25, 30, 40].map((v) => (
                <option key={v} value={v}>
                  {v}% d&apos;absents
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Panneau de configuration Horaires & Modulation propre au site */}
      {configOuverte && peutValider && (
        <div className="space-y-4 rounded-xl border border-[#223A66]/25 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <Settings2 className="h-4 w-4 text-[#B82F29]" />
              <span>Configuration Horaires, Shifts &amp; Modulation du site</span>
            </div>
            <button
              type="button"
              onClick={() => setConfigOuverte(false)}
              className="text-xs font-semibold text-[#5D6F8F] hover:text-[#223A66]"
            >
              Fermer
            </button>
          </div>

          {/* 1. Règle de modulation / banque d'heures */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#223A66]">
                <input
                  type="checkbox"
                  checked={configSite.modulation.actif}
                  onChange={(e) =>
                    majConfigSite({
                      ...configSite,
                      modulation: { ...configSite.modulation, actif: e.target.checked },
                    })
                  }
                />
                Activer le compteur Modulation / Fermeture site (ex. +20 min/j → 10 j/an)
              </label>
              {configSite.modulation.actif && (
                <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  Estimation : ~{estimerJoursModulationAnnuels(configSite.modulation.minutesParJour)} j/an
                </span>
              )}
            </div>

            {configSite.modulation.actif && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5D6F8F]">
                    Minutes en plus / jour
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={configSite.modulation.minutesParJour}
                    onChange={(e) => {
                      const mins = Number(e.target.value)
                      majConfigSite({
                        ...configSite,
                        modulation: {
                          ...configSite.modulation,
                          minutesParJour: mins,
                          joursAnnuels: Math.round(estimerJoursModulationAnnuels(mins)),
                        },
                      })
                    }}
                    className="w-full rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5D6F8F]">
                    Jours de fermeture / an (compteur)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={configSite.modulation.joursAnnuels}
                    onChange={(e) =>
                      majConfigSite({
                        ...configSite,
                        modulation: { ...configSite.modulation, joursAnnuels: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5D6F8F]">
                    Nom du compteur
                  </label>
                  <input
                    value={configSite.modulation.libelleCompteur}
                    onChange={(e) =>
                      majConfigSite({
                        ...configSite,
                        modulation: { ...configSite.modulation, libelleCompteur: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs text-[#223A66]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. Bandes horaires / shifts actifs sur ce site */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#223A66]">
                Bandes horaires / shifts sur ce site ({bandesActives.length} actifs / {configSite.bandes.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  majConfigSite({ ...configSite, bandes: BANDES_DEFAUT })
                  setEditionBandeId(null)
                  toast.info('Bandes horaires réinitialisées par défaut')
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5D6F8F] hover:text-[#223A66]"
              >
                <RotateCcw className="h-3 w-3" />
                Réinitialiser
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {configSite.bandes.map((b) =>
                editionBandeId === b.id ? (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#223A66] bg-white p-1.5 text-xs shadow-xs"
                  >
                    <input
                      value={editBandeNom}
                      onChange={(e) => setEditBandeNom(e.target.value)}
                      placeholder="Nom"
                      className="w-32 rounded border border-[#D3D8E0] px-2 py-1 text-xs font-semibold text-[#223A66]"
                    />
                    <input
                      value={editBandeHoraires}
                      onChange={(e) => setEditBandeHoraires(e.target.value)}
                      placeholder="Horaires"
                      className="w-36 rounded border border-[#D3D8E0] px-2 py-1 text-xs text-[#223A66]"
                    />
                    <label className="inline-flex items-center gap-1 text-[11px] text-[#223A66]">
                      <input
                        type="checkbox"
                        checked={editBandeDemi}
                        onChange={(e) => setEditBandeDemi(e.target.checked)}
                      />
                      ½ j
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!editBandeNom.trim() || !editBandeHoraires.trim()) return
                        majConfigSite({
                          ...configSite,
                          bandes: configSite.bandes.map((x) =>
                            x.id === b.id
                              ? {
                                  ...x,
                                  nom: editBandeNom.trim(),
                                  horaires: editBandeHoraires.trim(),
                                  estDemiJournee: editBandeDemi,
                                }
                              : x,
                          ),
                        })
                        setEditionBandeId(null)
                        toast.success('Bande horaire mise à jour')
                      }}
                      className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                      title="Enregistrer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditionBandeId(null)}
                      className="rounded bg-[#F2F4F7] p-1 text-[#5D6F8F] hover:text-[#223A66]"
                      title="Annuler"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={b.id}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                      b.actif
                        ? 'border-[#223A66]/30 bg-[#F2F4F7] text-[#223A66]'
                        : 'border-[#D3D8E0] bg-white text-[#5D6F8F] opacity-60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={b.actif}
                      onChange={(e) =>
                        majConfigSite({
                          ...configSite,
                          bandes: configSite.bandes.map((x) =>
                            x.id === b.id ? { ...x, actif: e.target.checked } : x,
                          ),
                        })
                      }
                    />
                    <span className="font-semibold">{b.nom}</span>
                    <span className="text-[11px] text-[#5D6F8F]">{b.horaires}</span>
                    {b.estDemiJournee && (
                      <span className="rounded bg-white px-1 text-[10px] font-bold text-[#223A66]">
                        ½j
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditionBandeId(b.id)
                        setEditBandeNom(b.nom)
                        setEditBandeHoraires(b.horaires)
                        setEditBandeDemi(b.estDemiJournee)
                      }}
                      className="text-[#5D6F8F] hover:text-[#223A66]"
                      title="Modifier ce shift"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        majConfigSite({
                          ...configSite,
                          bandes: configSite.bandes.filter((x) => x.id !== b.id),
                        })
                        toast.info(`Shift « ${b.nom} » supprimé`)
                      }}
                      className="text-[#5D6F8F] hover:text-[#B82F29]"
                      title="Supprimer ce shift"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ),
              )}
            </div>

            <form onSubmit={ajouterBandeSite} className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-12">
              <input
                required
                value={nouvelleBandeNom}
                onChange={(e) => setNouvelleBandeNom(e.target.value)}
                placeholder="Nouveau shift (ex. Coupé Quai, Week-end...)"
                className="rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs text-[#223A66] sm:col-span-4"
              />
              <input
                required
                value={nouvelleBandeHoraires}
                onChange={(e) => setNouvelleBandeHoraires(e.target.value)}
                placeholder="Horaires (ex. 06h00–10h00 / 14h00–18h00)"
                className="rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs text-[#223A66] sm:col-span-4"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-[#223A66] sm:col-span-2">
                <input
                  type="checkbox"
                  checked={nouvelleBandeDemi}
                  onChange={(e) => setNouvelleBandeDemi(e.target.checked)}
                />
                ½ journée
              </label>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50] sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Panneau de gestion des fermetures du site hébergeur */}
      {fermetureOuverte && peutValider && (
        <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[#223A66]">
              <Building2 className="h-4 w-4 text-indigo-700" />
              <span>Fermetures du site hébergeur / client</span>
            </div>
            <button
              type="button"
              onClick={() => setFermetureOuverte(false)}
              className="text-xs text-[#5D6F8F] hover:text-[#223A66]"
            >
              Fermer
            </button>
          </div>
          <form onSubmit={ajouterFermeture} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              required
              value={fermLibelle}
              onChange={(e) => setFermLibelle(e.target.value)}
              placeholder="Ex. Fermeture annuelle usine, Inventaire client..."
              className="rounded-lg border border-[#D3D8E0] bg-white px-3 py-1.5 text-xs text-[#223A66] sm:col-span-5"
            />
            <input
              type="date"
              required
              value={fermDebut}
              onChange={(e) => {
                setFermDebut(e.target.value)
                if (!fermFin || fermFin < e.target.value) setFermFin(e.target.value)
              }}
              className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs text-[#223A66] sm:col-span-3"
            />
            <input
              type="date"
              required
              min={fermDebut}
              value={fermFin}
              onChange={(e) => setFermFin(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs text-[#223A66] sm:col-span-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter
            </button>
          </form>
          {fermetures.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {fermetures.map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#223A66]"
                >
                  <span>
                    {f.libelle} ({formaterDateFr(f.dateDebut)}
                    {f.dateFin !== f.dateDebut ? ` → ${formaterDateFr(f.dateFin)}` : ''})
                  </span>
                  <button
                    type="button"
                    onClick={() => supprimerFermeture(f.id)}
                    title="Supprimer"
                    className="text-[#5D6F8F] hover:text-[#B82F29]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Formulaire intelligent (collapsible) */}
      {formulaireOuvert && (
        <form
          onSubmit={gererDemande}
          className="space-y-3 rounded-xl border border-[#223A66]/30 bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Collaborateur</label>
              <select
                required
                value={collaborateurId}
                onChange={(e) => setCollaborateurId(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm text-[#223A66]"
              >
                <option value="">Sélectionner...</option>
                {actifs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Type d&apos;absence</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as TypeConge)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm text-[#223A66]"
              >
                <option value="conges_payes">Congés payés</option>
                <option value="rtt">RTT / Récupération</option>
                <option value="formation">Formation</option>
                <option value="maladie">Maladie</option>
                <option value="autre">Autre</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Date de début</label>
              <input
                type="date"
                required
                value={dateDebut}
                onChange={(e) => {
                  setDateDebut(e.target.value)
                  if (!dateFin || dateFin < e.target.value) setDateFin(e.target.value)
                }}
                className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Date de fin</label>
              <input
                type="date"
                required
                min={dateDebut}
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
              />
            </div>
          </div>

          {/* Raccourcis de période + Bandes d'heures configurées sur le site */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#5D6F8F]">Raccourcis :</span>
            <button
              type="button"
              onClick={() => {
                const d = ajouterJoursIso(1)
                setDateDebut(d)
                setDateFin(d)
              }}
              className="rounded-md bg-[#F2F4F7] px-2 py-1 font-semibold text-[#223A66] hover:bg-[#D3D8E0]/60"
            >
              Demain
            </button>
            <button
              type="button"
              onClick={() => {
                const { debut, fin } = semaineProchaineIso()
                setDateDebut(debut)
                setDateFin(fin)
              }}
              className="rounded-md bg-[#F2F4F7] px-2 py-1 font-semibold text-[#223A66] hover:bg-[#D3D8E0]/60"
            >
              Semaine prochaine (5 j)
            </button>
            <span className="mx-1 text-[#D3D8E0]">|</span>
            <span className="font-semibold text-[#5D6F8F]">Shift / Bande site :</span>
            {bandesActives.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBandeHoraireId(b.id)}
                title={b.horaires}
                className={`rounded-md px-2 py-1 font-semibold transition ${
                  bandeHoraireId === b.id
                    ? 'bg-[#223A66] text-white'
                    : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/60'
                }`}
              >
                {b.nom}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setBandeHoraireId('heures')}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                bandeHoraireId === 'heures'
                  ? 'bg-[#223A66] text-white'
                  : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/60'
              }`}
            >
              Heures précises
            </button>
          </div>

          {bandeHoraireId === 'heures' && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#F2F4F7] p-2.5 text-xs">
              <Clock className="h-3.5 w-3.5 text-[#223A66]" />
              <span className="font-semibold text-[#223A66]">Créneau précis :</span>
              <input
                type="time"
                value={heureDebut}
                onChange={(e) => setHeureDebut(e.target.value)}
                className="rounded-md border border-[#D3D8E0] bg-white px-2 py-1 text-xs text-[#223A66]"
              />
              <span className="text-[#5D6F8F]">à</span>
              <input
                type="time"
                value={heureFin}
                onChange={(e) => setHeureFin(e.target.value)}
                className="rounded-md border border-[#D3D8E0] bg-white px-2 py-1 text-xs text-[#223A66]"
              />
            </div>
          )}

          {/* Compteur Modulation / Fermeture site */}
          {configSite.modulation.actif && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/60 px-3 py-2 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[#223A66]">
                <input
                  type="checkbox"
                  checked={imputerModulation}
                  onChange={(e) => setImputerModulation(e.target.checked)}
                />
                Imputer sur « {configSite.modulation.libelleCompteur} » (préserve les CP légaux)
              </label>
              {collaborateurId && (
                <span className="font-bold text-teal-800">
                  Solde {anneeCourante} : {joursModulationUtilisesCollab} / {configSite.modulation.joursAnnuels} j utilisés
                  {' '}(reste {Math.max(0, configSite.modulation.joursAnnuels - joursModulationUtilisesCollab)} j)
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <input
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                placeholder="Motif / commentaire (ex. Examen CACES, Congés été...)"
                className="min-w-[220px] flex-1 rounded-lg border border-[#D3D8E0] px-3 py-1.5 text-sm text-[#223A66]"
              />
            </div>

            <div className="flex items-center gap-3">
              {dureeCalculee > 0 && (
                <span className="rounded-lg bg-[#223A66]/10 px-2.5 py-1 text-xs font-bold text-[#223A66]">
                  {dureeCalculee} j ouvré{dureeCalculee > 1 ? 's' : ''}
                </span>
              )}
              <button
                type="submit"
                className="rounded-lg bg-[#223A66] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a2d50]"
              >
                Enregistrer
              </button>
            </div>
          </div>

          {/* Alerte fermeture site hébergeur */}
          {fermeturesSaisie.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3 text-xs text-indigo-950">
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
                <div>
                  <strong>Fermeture site hébergeur détectée :</strong> cette période chevauche{' '}
                  {fermeturesSaisie.map((f) => `« ${f.libelle} »`).join(', ')}.
                </div>
              </div>
              {configSite.modulation.actif && !imputerModulation && (
                <button
                  type="button"
                  onClick={() => setImputerModulation(true)}
                  className="rounded-md bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-700"
                >
                  Imputer sur Modulation (préserver CP)
                </button>
              )}
            </div>
          )}

          {/* Alerte intelligente de seuil & chevauchement d'absences */}
          {dateDebut && (conflitsSaisie.length > 0 || seuilDepasseSaisie) && (
            <div
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                seuilDepasseSaisie
                  ? 'border-[#B82F29] bg-[#B82F29]/10 text-[#8D001A]'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  seuilDepasseSaisie ? 'text-[#B82F29]' : 'text-amber-700'
                }`}
              />
              <div>
                <strong>
                  {seuilDepasseSaisie
                    ? `Seuil site dépassé (${tauxProjeteSaisie}% ≥ ${seuilPct}%) :`
                    : `Chevauchement d'effectif (${tauxProjeteSaisie}% d'absents) :`}
                </strong>{' '}
                {conflitsSaisie.length} autre(s) collaborateur(s) déjà absent(s) sur cette période
                {conflitsSaisie.length > 0 && (
                  <>
                    {' '}(
                    {conflitsSaisie
                      .map((c) => collaborateurs.find((x) => x.id === c.collaborateurId)?.nom ?? '—')
                      .join(', ')}
                    )
                  </>
                )}
                .
              </div>
            </div>
          )}
        </form>
      )}

      {/* Filtres rapides */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D3D8E0] bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tous', label: `Toutes (${conges.length})` },
            { id: 'pending', label: `En attente (${enAttente})` },
            { id: 'approved', label: `Validées (${valides})` },
            { id: 'rejected', label: 'Refusées' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltreStatut(f.id as typeof filtreStatut)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                filtreStatut === f.id
                  ? 'bg-[#223A66] text-white'
                  : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={filtreCollab}
          onChange={(e) => setFiltreCollab(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1 text-xs font-semibold text-[#223A66]"
        >
          <option value="">Tous les collaborateurs</option>
          {collaborateurs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
      </div>

      {/* Vue Planning Mensuel ultra-visuel */}
      {vue === 'calendrier' ? (
        <div className="space-y-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#223A66]">Planning visuel d&apos;équipe</h2>
              <p className="text-[11px] text-[#5D6F8F]">
                Seuil site : <strong>{seuilPct}%</strong> · Survolez une case pour le détail
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMoisCalendrier((m) => decalageMois(m, -1))}
                aria-label="Mois précédent"
                className="rounded-lg border border-[#D3D8E0] bg-white p-1.5 text-[#223A66] hover:bg-[#F2F4F7]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="month"
                value={moisCalendrier}
                onChange={(e) => setMoisCalendrier(e.target.value)}
                className="rounded-lg border border-[#D3D8E0] px-2.5 py-1 text-xs font-semibold text-[#223A66]"
              />
              <button
                type="button"
                onClick={() => setMoisCalendrier((m) => decalageMois(m, 1))}
                aria-label="Mois suivant"
                className="rounded-lg border border-[#D3D8E0] bg-white p-1.5 text-[#223A66] hover:bg-[#F2F4F7]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMoisCalendrier(new Date().toISOString().slice(0, 7))}
                className="rounded-lg bg-[#F2F4F7] px-2.5 py-1 text-xs font-semibold text-[#223A66] hover:bg-[#D3D8E0]/60"
              >
                Aujourd&apos;hui
              </button>
            </div>
          </div>

          {/* Légende visuelle */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5D6F8F]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#223A66]" /> CP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-teal-600" /> Modulation (BH)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-sky-600" /> RTT / Récup
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-purple-600" /> Formation
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#B82F29]" /> Maladie
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-amber-300" /> En attente N+1
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs border border-indigo-300 bg-indigo-100" /> Fermeture site
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-white px-2.5 py-2 text-left font-bold text-[#223A66]">
                    Collaborateur
                  </th>
                  {joursDuMois.map((j) => {
                    const estAuj = j.iso === aujourdHui
                    const ferm = fermetures.find((f) => f.dateDebut <= j.iso && f.dateFin >= j.iso)
                    return (
                      <th
                        key={j.iso}
                        title={ferm ? `Fermeture site : ${ferm.libelle}` : j.iso}
                        className={`min-w-[26px] border-l border-[#D3D8E0]/50 px-1 py-1 text-center ${
                          estAuj
                            ? 'bg-[#B82F29] text-white'
                            : ferm
                              ? 'bg-indigo-100 text-indigo-900'
                              : j.weekend
                                ? 'bg-[#F2F4F7] text-[#5D6F8F]'
                                : 'text-[#223A66]'
                        }`}
                      >
                        <div className="text-[9px] font-medium opacity-75">{j.initiale}</div>
                        <div className="font-bold">{j.jour}</div>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {actifs.map((collab) => (
                  <tr key={collab.id} className="border-t border-[#D3D8E0] hover:bg-[#F2F4F7]/40">
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-2.5 py-2 font-semibold text-[#223A66]">
                      {collab.nom}
                    </td>
                    {joursDuMois.map((j) => {
                      const ferm = fermetures.find((f) => f.dateDebut <= j.iso && f.dateFin >= j.iso)
                      const abs = conges.find(
                        (c) =>
                          c.collaborateurId === collab.id &&
                          c.statut !== 'rejected' &&
                          c.dateDebut <= j.iso &&
                          c.dateFin >= j.iso,
                      )
                      const styleAbs = abs ? styleCelluleAbsence(abs.type, abs.statut, abs.motif) : null
                      return (
                        <td
                          key={j.iso}
                          title={
                            ferm
                              ? `Fermeture site : ${ferm.libelle}${abs ? ` · ${LIBELLES_TYPE[abs.type]?.label ?? abs.type}` : ''}`
                              : abs
                                ? `${collab.nom} — ${LIBELLES_TYPE[abs.type]?.label ?? abs.type} (${abs.statut === 'approved' ? 'Validé' : 'En attente'})${abs.motif ? ` · ${abs.motif}` : ''}`
                                : ''
                          }
                          className={`h-8 border-l border-[#D3D8E0]/50 text-center text-[10px] ${
                            j.weekend
                              ? 'bg-[#F2F4F7]'
                              : abs && styleAbs
                                ? styleAbs.bg
                                : ferm
                                  ? 'bg-indigo-50 text-indigo-400'
                                  : j.iso === aujourdHui
                                    ? 'bg-[#B82F29]/5'
                                    : ''
                          }`}
                        >
                          {!j.weekend && (abs && styleAbs ? styleAbs.sigle : ferm ? '×' : '')}
                        </td>
                      )
                    })}
                  </tr>
                ))}

                {/* Ligne de synthèse : absents par jour + déclenchement seuil site */}
                <tr className="border-t-2 border-[#223A66]/30 bg-[#F2F4F7]/80 font-bold">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-[#F2F4F7] px-2.5 py-2 text-[11px] text-[#223A66]">
                    Absents / jour
                  </td>
                  {joursDuMois.map((j) => {
                    if (j.weekend) {
                      return <td key={j.iso} className="border-l border-[#D3D8E0]/50 bg-[#F2F4F7]" />
                    }
                    const nb = conges.filter(
                      (c) => c.statut !== 'rejected' && c.dateDebut <= j.iso && c.dateFin >= j.iso,
                    ).length
                    const pct = actifs.length > 0 ? Math.round((nb / actifs.length) * 100) : 0
                    const alerte = nb > 0 && pct >= seuilPct
                    return (
                      <td
                        key={j.iso}
                        title={`${nb} absent(s) (${pct}% de l'effectif)`}
                        className={`border-l border-[#D3D8E0]/50 py-1.5 text-center text-[10px] ${
                          alerte
                            ? 'bg-[#B82F29] text-white'
                            : nb > 0
                              ? 'text-[#223A66]'
                              : 'text-[#5D6F8F]/40'
                        }`}
                      >
                        {nb > 0 ? nb : '·'}
                      </td>
                    )
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Vue Liste enrichie */
        <div className="space-y-2">
          {congesFiltres.map((c) => {
            const collab = collaborateurs.find((x) => x.id === c.collaborateurId)
            const valideurN1 = collab?.managerId
              ? collaborateurs.find((x) => x.id === collab.managerId)
              : null
            const typeInfo = LIBELLES_TYPE[c.type] ?? {
              label: c.type.replace(/_/g, ' '),
              classe: 'bg-slate-100 text-slate-700',
            }
            const memeJour = c.dateDebut === c.dateFin
            const nbJours = c.dureeJours || calculerJoursOuvres(c.dateDebut, c.dateFin, c.demiJournee)

            return (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#223A66]">
                      {collab?.nom ?? 'Collaborateur'}
                      {collab && !collab.actif && (
                        <span className="ml-1.5 text-[11px] font-normal text-[#5D6F8F]">(Sorti)</span>
                      )}
                    </p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${typeInfo.classe}`}>
                      {typeInfo.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[#5D6F8F]">
                      {nbJours} j
                    </span>
                    {valideurN1 && (
                      <span className="rounded-full border border-[#223A66]/20 bg-[#F2F4F7] px-2 py-0.5 text-[10px] font-semibold text-[#223A66]">
                        Valideur N+1 : {valideurN1.nom}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#5D6F8F]">
                    {memeJour
                      ? `Le ${formaterDateFr(c.dateDebut)}`
                      : `Du ${formaterDateFr(c.dateDebut)} au ${formaterDateFr(c.dateFin)}`}
                    {c.motif ? ` · ${c.motif}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <BadgeAlerte
                    niveau={
                      c.statut === 'approved'
                        ? 'conforme'
                        : c.statut === 'rejected'
                          ? 'critique'
                          : 'attention'
                    }
                    libelle={
                      c.statut === 'approved'
                        ? 'Validé'
                        : c.statut === 'rejected'
                          ? 'Refusé'
                          : 'En attente'
                    }
                    compact
                  />
                  {peutValider && c.statut === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await majStatutConge(siteId, c.id, 'approved')
                          toast.success('Congé validé')
                          await onRafraichir()
                        }}
                        className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await majStatutConge(siteId, c.id, 'rejected')
                          toast.info('Congé refusé')
                          await onRafraichir()
                        }}
                        className="rounded-lg bg-[#B82F29] p-1.5 text-white hover:bg-[#8D001A]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
