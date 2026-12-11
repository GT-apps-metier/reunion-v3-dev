import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Flame,
  Kanban,
  List,
  Plus,
  Search,
  User,
} from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { telechargerCsvExcel } from '../services/serviceExportCsv'
import { creerAction, majStatutAction } from '../services/serviceReunions'
import type { ActionPilotage, Collaborateur, StatutAction } from '../types/reunions'

type PrioriteAction = ActionPilotage['priorite']

interface VueActionsProps {
  siteId: string
  actions: ActionPilotage[]
  collaborateurs: Collaborateur[]
  peutEditer: boolean
  onRafraichir: () => Promise<void>
}

const LIBELLES_STATUT: Record<StatutAction, string> = {
  pending: 'À faire',
  in_progress: 'En cours',
  completed: 'Terminée',
  cancelled: 'Annulée',
}

const CONFIG_PRIORITE: Record<PrioriteAction, { label: string; classe: string; ordre: number }> = {
  haute: { label: 'Haute', classe: 'bg-[#B82F29]/12 text-[#B82F29]', ordre: 0 },
  normale: { label: 'Normale', classe: 'bg-[#223A66]/10 text-[#223A66]', ordre: 1 },
  basse: { label: 'Basse', classe: 'bg-slate-100 text-slate-600', ordre: 2 },
}

function ajouterJoursIso(jours: number): string {
  const d = new Date()
  d.setDate(d.getDate() + jours)
  return d.toISOString().slice(0, 10)
}

function calculerLibelleEcheance(echeance: string | null, aujourdHui: string): {
  texte: string
  enRetard: boolean
  urgent: boolean
} {
  if (!echeance) return { texte: 'Sans échéance', enRetard: false, urgent: false }
  const d1 = new Date(`${aujourdHui}T00:00:00`).getTime()
  const d2 = new Date(`${echeance.slice(0, 10)}T00:00:00`).getTime()
  const diffJours = Math.round((d2 - d1) / 86_400_000)

  if (diffJours < 0) {
    return {
      texte: `En retard de ${Math.abs(diffJours)} j`,
      enRetard: true,
      urgent: true,
    }
  }
  if (diffJours === 0) return { texte: "Aujourd'hui", enRetard: false, urgent: true }
  if (diffJours === 1) return { texte: 'Demain', enRetard: false, urgent: true }
  if (diffJours <= 7) return { texte: `Dans ${diffJours} j`, enRetard: false, urgent: false }
  return { texte: echeance.slice(0, 10), enRetard: false, urgent: false }
}

export function VueActions({
  siteId,
  actions,
  collaborateurs,
  peutEditer,
  onRafraichir,
}: VueActionsProps) {
  const [modeAffichage, setModeAffichage] = useState<'liste' | 'kanban'>('liste')
  const [filtre, setFiltre] = useState<'toutes' | 'retard' | StatutAction>('toutes')
  const [filtreResp, setFiltreResp] = useState('')
  const [recherche, setRecherche] = useState('')

  const [description, setDescription] = useState('')
  const [responsableId, setResponsableId] = useState('')
  const [echeance, setEcheance] = useState('')
  const [priorite, setPriorite] = useState<PrioriteAction>('normale')

  const [aujourdHui] = useState(() => new Date().toISOString().slice(0, 10))
  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])

  const stats = useMemo(() => {
    let retard = 0
    let aFaire = 0
    let enCours = 0
    let terminees = 0
    for (const a of actions) {
      if (a.statut === 'completed') terminees++
      else if (a.statut === 'in_progress') enCours++
      else if (a.statut === 'pending') aFaire++

      if (
        (a.statut === 'pending' || a.statut === 'in_progress') &&
        Boolean(a.echeance && a.echeance < aujourdHui)
      ) {
        retard++
      }
    }
    const taux = actions.length > 0 ? Math.round((terminees / actions.length) * 100) : 0
    return { retard, aFaire, enCours, terminees, taux }
  }, [actions, aujourdHui])

  /** Filtrage + tri intelligent : retards d'abord, puis priorité, puis échéance la plus proche */
  const actionsFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return actions
      .filter((a) => {
        if (filtre === 'retard') {
          const estRetard =
            (a.statut === 'pending' || a.statut === 'in_progress') &&
            Boolean(a.echeance && a.echeance < aujourdHui)
          if (!estRetard) return false
        } else if (filtre !== 'toutes' && a.statut !== filtre) {
          return false
        }
        if (filtreResp && a.responsableId !== filtreResp) return false
        if (q) {
          const nomResp = collaborateurs.find((c) => c.id === a.responsableId)?.nom ?? ''
          if (
            !a.description.toLowerCase().includes(q) &&
            !nomResp.toLowerCase().includes(q)
          ) {
            return false
          }
        }
        return true
      })
      .sort((a, b) => {
        const aDone = a.statut === 'completed' || a.statut === 'cancelled' ? 1 : 0
        const bDone = b.statut === 'completed' || b.statut === 'cancelled' ? 1 : 0
        if (aDone !== bDone) return aDone - bDone

        const aRetard = !aDone && Boolean(a.echeance && a.echeance < aujourdHui) ? 0 : 1
        const bRetard = !bDone && Boolean(b.echeance && b.echeance < aujourdHui) ? 0 : 1
        if (aRetard !== bRetard) return aRetard - bRetard

        const pA = CONFIG_PRIORITE[a.priorite]?.ordre ?? 1
        const pB = CONFIG_PRIORITE[b.priorite]?.ordre ?? 1
        if (pA !== pB) return pA - pB

        return (a.echeance || '9999-12-31').localeCompare(b.echeance || '9999-12-31')
      })
  }, [actions, filtre, filtreResp, recherche, collaborateurs, aujourdHui])

  const copierRelance = async () => {
    const ouvertes = actionsFiltrees.filter(
      (a) => a.statut === 'pending' || a.statut === 'in_progress',
    )
    if (ouvertes.length === 0) {
      toast.info('Aucune action ouverte à relancer dans ce filtre.')
      return
    }
    const nomResp = filtreResp
      ? collaborateurs.find((c) => c.id === filtreResp)?.nom
      : 'l’équipe'
    const texte = [
      `Bonjour ${nomResp}, rappel des actions ouvertes du Point 15 :`,
      ...ouvertes.map((a) => {
        const resp = collaborateurs.find((c) => c.id === a.responsableId)?.nom
        const echeanceInfo = a.echeance ? ` — échéance : ${a.echeance}` : ''
        const prefixe = a.echeance && a.echeance < aujourdHui ? '🔴 [RETARD] ' : '• '
        return `${prefixe}${a.description}${resp && !filtreResp ? ` (${resp})` : ''}${echeanceInfo}`
      }),
    ].join('\n')
    await navigator.clipboard.writeText(texte)
    toast.success(`Relance copiée (${ouvertes.length} action(s)) — prête pour Teams / mail`)
  }

  const exporterCsv = () => {
    if (actionsFiltrees.length === 0) {
      toast.info('Aucune action à exporter dans ce filtre.')
      return
    }
    const lignes = actionsFiltrees.map((a) => {
      const resp = collaborateurs.find((c) => c.id === a.responsableId)?.nom ?? 'Non assigné'
      const enRetard =
        Boolean(a.echeance) &&
        a.echeance! < aujourdHui &&
        a.statut !== 'completed' &&
        a.statut !== 'cancelled'
      return [
        a.description,
        resp,
        LIBELLES_STATUT[a.statut],
        a.priorite,
        a.echeance ?? '',
        enRetard ? 'Oui' : 'Non',
      ]
    })
    telechargerCsvExcel(
      `plan-actions-gt-${aujourdHui}.csv`,
      ['Description', 'Responsable', 'Statut', 'Priorité', 'Échéance', 'En retard'],
      lignes,
    )
    toast.success(`Export Excel téléchargé (${actionsFiltrees.length} action(s))`)
  }

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!description.trim()) return
    await creerAction(siteId, {
      reunionId: null,
      description: description.trim(),
      responsableId: responsableId || null,
      echeance: echeance || null,
      statut: 'pending',
      priorite,
    })
    toast.success('Action ajoutée au plan')
    setDescription('')
    setEcheance('')
    setPriorite('normale')
    await onRafraichir()
  }

  const changerStatut = async (id: string, statut: StatutAction) => {
    await majStatutAction(siteId, id, statut)
    toast.success(`Statut mis à jour : ${LIBELLES_STATUT[statut]}`)
    await onRafraichir()
  }

  const rendreCarteAction = (a: ActionPilotage, compact = false) => {
    const resp = collaborateurs.find((c) => c.id === a.responsableId)
    const estOuverte = a.statut === 'pending' || a.statut === 'in_progress'
    const infoDate = calculerLibelleEcheance(a.echeance, aujourdHui)
    const enRetard = estOuverte && infoDate.enRetard
    const prio = CONFIG_PRIORITE[a.priorite] ?? CONFIG_PRIORITE.normale

    const bordureGauche = enRetard
      ? 'border-l-[#B82F29]'
      : a.statut === 'completed'
        ? 'border-l-emerald-600'
        : a.statut === 'in_progress'
          ? 'border-l-amber-500'
          : 'border-l-[#223A66]'

    return (
      <div
        key={a.id}
        className={`flex flex-col justify-between gap-2.5 rounded-xl border border-[#D3D8E0] border-l-4 ${bordureGauche} bg-white ${
          compact ? 'p-3' : 'p-4 sm:flex-row sm:items-center'
        } shadow-xs transition hover:shadow-sm`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${prio.classe}`}>
              {prio.label}
            </span>
            {enRetard && <BadgeAlerte niveau="critique" libelle={infoDate.texte} compact />}
            {!enRetard && estOuverte && a.echeance && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  infoDate.urgent ? 'bg-amber-100 text-amber-800' : 'bg-[#F2F4F7] text-[#5D6F8F]'
                }`}
              >
                <Calendar className="h-3 w-3" />
                {infoDate.texte}
              </span>
            )}
          </div>

          <p
            className={`text-sm font-semibold leading-snug ${
              a.statut === 'completed' ? 'text-[#5D6F8F] line-through' : 'text-[#223A66]'
            }`}
          >
            {a.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5D6F8F]">
            <span className="inline-flex items-center gap-1">
              <User className="h-3 w-3" />
              <strong>{resp?.nom ?? 'Non assigné'}</strong>
            </span>
            {a.statut === 'completed' && a.echeance && (
              <span>Échéance : {a.echeance}</span>
            )}
          </div>
        </div>

        {peutEditer && (
          <div className={`flex items-center gap-1.5 ${compact ? 'pt-1 border-t border-[#F2F4F7] justify-end' : 'shrink-0'}`}>
            {a.statut === 'pending' && (
              <button
                type="button"
                onClick={() => changerStatut(a.id, 'in_progress')}
                title="Passer en cours"
                className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                En cours
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
            {a.statut !== 'completed' && (
              <button
                type="button"
                onClick={() => changerStatut(a.id, 'completed')}
                title="Marquer terminée"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {!compact && 'Solder'}
              </button>
            )}
            {!compact && (
              <select
                value={a.statut}
                onChange={(e) => changerStatut(a.id, e.target.value as StatutAction)}
                aria-label="Changer le statut"
                className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2 py-1.5 text-xs font-semibold text-[#223A66]"
              >
                <option value="pending">À faire</option>
                <option value="in_progress">En cours</option>
                <option value="completed">Terminée</option>
                <option value="cancelled">Annulée</option>
              </select>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* En-tête + Actions globales */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Plan d&apos;actions</h1>
          <p className="text-xs text-[#5D6F8F]">
            Tri intelligent par urgence · Avancement global : <strong>{stats.taux}%</strong> ({stats.terminees}/{actions.length} soldées)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#D3D8E0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setModeAffichage('liste')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                modeAffichage === 'liste' ? 'bg-[#223A66] text-white' : 'text-[#223A66] hover:bg-[#F2F4F7]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setModeAffichage('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                modeAffichage === 'kanban' ? 'bg-[#223A66] text-white' : 'text-[#223A66] hover:bg-[#F2F4F7]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>

          <button
            type="button"
            onClick={copierRelance}
            className="inline-flex items-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
          >
            <ClipboardCopy className="h-3.5 w-3.5" />
            Relancer
          </button>
          <button
            type="button"
            onClick={exporterCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D3D8E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#F2F4F7]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {/* KPIs cliquables (filtres rapides) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setFiltre(filtre === 'retard' ? 'toutes' : 'retard')}
          className={`rounded-xl border p-3 text-left transition ${
            filtre === 'retard'
              ? 'border-[#B82F29] bg-[#B82F29]/5 ring-2 ring-[#B82F29]/20'
              : 'border-[#D3D8E0] bg-white hover:border-[#B82F29]/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#B82F29]">
            <span>En retard</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="mt-1 text-2xl font-bold text-[#B82F29]">{stats.retard}</p>
        </button>

        <button
          type="button"
          onClick={() => setFiltre(filtre === 'pending' ? 'toutes' : 'pending')}
          className={`rounded-xl border p-3 text-left transition ${
            filtre === 'pending'
              ? 'border-[#223A66] bg-[#223A66]/5 ring-2 ring-[#223A66]/20'
              : 'border-[#D3D8E0] bg-white hover:border-[#223A66]/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#223A66]">
            <span>À faire</span>
            <Flame className="h-4 w-4 text-[#223A66]/70" />
          </div>
          <p className="mt-1 text-2xl font-bold text-[#223A66]">{stats.aFaire}</p>
        </button>

        <button
          type="button"
          onClick={() => setFiltre(filtre === 'in_progress' ? 'toutes' : 'in_progress')}
          className={`rounded-xl border p-3 text-left transition ${
            filtre === 'in_progress'
              ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/20'
              : 'border-[#D3D8E0] bg-white hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>En cours</span>
            <ArrowRight className="h-4 w-4" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-700">{stats.enCours}</p>
        </button>

        <button
          type="button"
          onClick={() => setFiltre(filtre === 'completed' ? 'toutes' : 'completed')}
          className={`rounded-xl border p-3 text-left transition ${
            filtre === 'completed'
              ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/20'
              : 'border-[#D3D8E0] bg-white hover:border-emerald-500'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Soldées</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.terminees} <span className="text-xs font-medium text-[#5D6F8F]">({stats.taux}%)</span>
          </p>
        </button>
      </div>

      {/* Barre d'avancement */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#D3D8E0]/60">
        <div
          className="h-full rounded-full bg-emerald-600 transition-all duration-300"
          style={{ width: `${stats.taux}%` }}
        />
      </div>

      {/* Formulaire de saisie rapide intelligente */}
      {peutEditer && (
        <form
          onSubmit={gererAjout}
          className="space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nouvelle action à suivre..."
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-5"
            />
            <select
              value={responsableId}
              onChange={(e) => setResponsableId(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-3"
            >
              <option value="">Responsable...</option>
              {actifs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            <select
              value={priorite}
              onChange={(e) => setPriorite(e.target.value as PrioriteAction)}
              aria-label="Priorité"
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm font-semibold text-[#223A66] md:col-span-2"
            >
              <option value="haute">🔴 Haute</option>
              <option value="normale">🔵 Normale</option>
              <option value="basse">⚪ Basse</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </div>

          {/* Raccourcis d'échéance en 1 clic */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#5D6F8F]">Échéance :</span>
            {[
              { label: "Aujourd'hui", jours: 0 },
              { label: 'Demain', jours: 1 },
              { label: '+7 jours', jours: 7 },
            ].map((r) => {
              const val = ajouterJoursIso(r.jours)
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => setEcheance(val)}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    echeance === val
                      ? 'bg-[#223A66] text-white'
                      : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/60'
                  }`}
                >
                  {r.label}
                </button>
              )
            })}
            <input
              type="date"
              value={echeance}
              onChange={(e) => setEcheance(e.target.value)}
              className="rounded-md border border-[#D3D8E0] px-2 py-1 text-xs text-[#223A66]"
            />
            {echeance && (
              <button
                type="button"
                onClick={() => setEcheance('')}
                className="text-[#5D6F8F] underline hover:text-[#B82F29]"
              >
                Effacer
              </button>
            )}
          </div>
        </form>
      )}

      {/* Barre de recherche & filtres */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5D6F8F]" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher une action ou un responsable..."
            className="w-full rounded-lg border border-[#D3D8E0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#223A66]"
          />
        </div>
        <select
          value={filtreResp}
          onChange={(e) => setFiltreResp(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
        >
          <option value="">Tous responsables</option>
          {actifs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        {filtre !== 'toutes' && (
          <button
            type="button"
            onClick={() => setFiltre('toutes')}
            className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#B82F29] hover:bg-[#B82F29]/5"
          >
            Réinitialiser le filtre
          </button>
        )}
      </div>

      {/* Affichage Liste ou Kanban */}
      {modeAffichage === 'liste' ? (
        <div className="space-y-2">
          {actionsFiltrees.length === 0 ? (
            <div className="rounded-2xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
              Aucune action dans cette vue.
            </div>
          ) : (
            actionsFiltrees.map((a) => rendreCarteAction(a, false))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {(
            [
              { statut: 'pending', titre: 'À faire', couleur: 'border-t-[#223A66]' },
              { statut: 'in_progress', titre: 'En cours', couleur: 'border-t-amber-500' },
              { statut: 'completed', titre: 'Terminées', couleur: 'border-t-emerald-600' },
            ] as const
          ).map((col) => {
            const items = actionsFiltrees.filter((a) => a.statut === col.statut)
            return (
              <div
                key={col.statut}
                className={`flex flex-col gap-2.5 rounded-2xl border border-[#D3D8E0] border-t-4 ${col.couleur} bg-[#F2F4F7]/60 p-3`}
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#223A66]">
                    {col.titre}
                  </h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#223A66] shadow-2xs">
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D3D8E0] py-6 text-center text-xs text-[#5D6F8F]">
                    Vide
                  </p>
                ) : (
                  items.map((a) => rendreCarteAction(a, true))
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
