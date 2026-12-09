import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, ClipboardCopy, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerAction, majStatutAction } from '../services/serviceReunions'
import type { ActionPilotage, Collaborateur, StatutAction } from '../types/reunions'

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

export function VueActions({
  siteId,
  actions,
  collaborateurs,
  peutEditer,
  onRafraichir,
}: VueActionsProps) {
  const [filtre, setFiltre] = useState<'toutes' | StatutAction>('toutes')
  const [filtreResp, setFiltreResp] = useState('')
  const [recherche, setRecherche] = useState('')
  const [description, setDescription] = useState('')
  const [responsableId, setResponsableId] = useState('')
  const [echeance, setEcheance] = useState('')

  const aujourdHui = new Date().toISOString().slice(0, 10)
  const terminees = actions.filter((a) => a.statut === 'completed').length
  const taux = actions.length > 0 ? Math.round((terminees / actions.length) * 100) : 0

  const actionsFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return actions.filter((a) => {
      if (filtre !== 'toutes' && a.statut !== filtre) return false
      if (filtreResp && a.responsableId !== filtreResp) return false
      if (q && !a.description.toLowerCase().includes(q)) return false
      return true
    })
  }, [actions, filtre, filtreResp, recherche])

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
      ...ouvertes.map((a) => `- ${a.description}${a.echeance ? ` (échéance : ${a.echeance})` : ''}`),
    ].join('\n')
    await navigator.clipboard.writeText(texte)
    toast.success(`Relance copiée (${ouvertes.length} action(s)) — prête pour Teams / mail`)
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
      priorite: 'normale',
    })
    toast.success('Action ajoutée au plan')
    setDescription('')
    setEcheance('')
    await onRafraichir()
  }

  const changerStatut = async (id: string, statut: StatutAction) => {
    await majStatutAction(siteId, id, statut)
    toast.success(`Statut mis à jour : ${LIBELLES_STATUT[statut]}`)
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Plan d&apos;actions</h1>
          <p className="text-xs text-[#5D6F8F]">
            Avancement global : <strong>{taux}%</strong> ({terminees}/{actions.length} soldées)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5D6F8F]" />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher..."
              className="rounded-lg border border-[#D3D8E0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#223A66]"
            />
          </div>
          <select
            value={filtreResp}
            onChange={(e) => setFiltreResp(e.target.value)}
            className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
          >
            <option value="">Tous responsables</option>
            {collaborateurs
              .filter((c) => c.actif)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={copierRelance}
            className="inline-flex items-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
          >
            <ClipboardCopy className="h-3.5 w-3.5" />
            Relancer
          </button>
          {(['toutes', 'pending', 'in_progress', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFiltre(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filtre === st
                  ? 'bg-[#223A66] text-white'
                  : 'border border-[#D3D8E0] bg-white text-[#223A66] hover:bg-[#F2F4F7]'
              }`}
            >
              {st === 'toutes' ? 'Toutes' : LIBELLES_STATUT[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Barre d'avancement */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#D3D8E0]/60">
        <div
          className="h-full rounded-full bg-emerald-600 transition-all"
          style={{ width: `${taux}%` }}
        />
      </div>

      {peutEditer && (
        <form
          onSubmit={gererAjout}
          className="grid grid-cols-1 gap-2 rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs md:grid-cols-12"
        >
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
            {collaborateurs
              .filter((c) => c.actif)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
          </select>
          <input
            type="date"
            value={echeance}
            onChange={(e) => setEcheance(e.target.value)}
            className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Ajouter
          </button>
        </form>
      )}

      <div className="space-y-2">
        {actionsFiltrees.length === 0 ? (
          <div className="rounded-2xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
            Aucune action dans cette vue.
          </div>
        ) : (
          actionsFiltrees.map((a) => {
            const resp = collaborateurs.find((c) => c.id === a.responsableId)
            const enRetard =
              (a.statut === 'pending' || a.statut === 'in_progress') &&
              Boolean(a.echeance && a.echeance < aujourdHui)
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
                className={`flex flex-col justify-between gap-3 rounded-xl border border-[#D3D8E0] border-l-4 ${bordureGauche} bg-white p-4 shadow-xs transition hover:shadow-sm sm:flex-row sm:items-center`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        a.statut === 'completed' ? 'text-[#5D6F8F] line-through' : 'text-[#223A66]'
                      }`}
                    >
                      {a.description}
                    </p>
                    {enRetard && <BadgeAlerte niveau="critique" libelle="En retard" compact />}
                  </div>
                  <p className="mt-1 text-xs text-[#5D6F8F]">
                    Responsable : <strong>{resp?.nom ?? 'Non assigné'}</strong> · Échéance :{' '}
                    <strong>{a.echeance || '—'}</strong>
                  </p>
                </div>

                {peutEditer && (
                  <div className="flex items-center gap-2">
                    <select
                      value={a.statut}
                      onChange={(e) => changerStatut(a.id, e.target.value as StatutAction)}
                      className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
                    >
                      <option value="pending">À faire</option>
                      <option value="in_progress">En cours</option>
                      <option value="completed">Terminée</option>
                      <option value="cancelled">Annulée</option>
                    </select>
                    {a.statut !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => changerStatut(a.id, 'completed')}
                        title="Marquer terminée"
                        className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
