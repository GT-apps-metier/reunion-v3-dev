import { useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, CalendarDays, Check, List, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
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

  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [collaborateurId, setCollaborateurId] = useState('')
  const [type, setType] = useState<TypeConge>('conges_payes')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [demiJournee, setDemiJournee] = useState(false)
  const [motif, setMotif] = useState('')

  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])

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

  const joursDuMois = useMemo(() => {
    const [an, mois] = moisCalendrier.split('-').map(Number)
    const nbJours = new Date(an, mois, 0).getDate()
    return Array.from({ length: nbJours }, (_, i) => {
      const jour = String(i + 1).padStart(2, '0')
      const iso = `${moisCalendrier}-${jour}`
      const dow = new Date(`${iso}T00:00:00`).getDay()
      return { jour: i + 1, iso, weekend: dow === 0 || dow === 6 }
    })
  }, [moisCalendrier])

  const gererDemande = async (e: FormEvent) => {
    e.preventDefault()
    if (!collaborateurId || !dateDebut) return
    const fin = dateFin || dateDebut
    await creerConge(siteId, {
      collaborateurId,
      type,
      dateDebut,
      dateFin: fin,
      demiJournee,
      dureeJours: dureeCalculee || 1,
      motif: motif.trim(),
    })
    toast.success(`Demande enregistrée (${dureeCalculee || 1} j ouvré(s))`)
    setDateDebut('')
    setDateFin('')
    setDemiJournee(false)
    setMotif('')
    setFormulaireOuvert(false)
    await onRafraichir()
  }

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

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#223A66]">
                <input
                  type="checkbox"
                  checked={demiJournee}
                  onChange={(e) => setDemiJournee(e.target.checked)}
                />
                Demi-journée
              </label>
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

          {/* Alerte intelligente de chevauchement d'absences */}
          {conflitsSaisie.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <strong>Alerte effectif :</strong> {conflitsSaisie.length} autre(s) collaborateur(s)
                déjà absent(s) sur cette période (
                {conflitsSaisie
                  .map((c) => collaborateurs.find((x) => x.id === c.collaborateurId)?.nom ?? '—')
                  .join(', ')}
                ).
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

      {/* Vue Planning Mensuel */}
      {vue === 'calendrier' ? (
        <div className="space-y-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#223A66]">Planning visuel d&apos;équipe</h2>
            <input
              type="month"
              value={moisCalendrier}
              onChange={(e) => setMoisCalendrier(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] px-2.5 py-1 text-xs font-semibold text-[#223A66]"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-white px-2 py-1.5 text-left font-bold text-[#223A66]">
                    Collaborateur
                  </th>
                  {joursDuMois.map((j) => (
                    <th
                      key={j.iso}
                      className={`px-1 py-1.5 text-center font-semibold ${
                        j.weekend ? 'bg-[#F2F4F7] text-[#5D6F8F]' : 'text-[#223A66]'
                      }`}
                    >
                      {j.jour}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {actifs.map((collab) => (
                  <tr key={collab.id} className="border-t border-[#D3D8E0]">
                    <td className="sticky left-0 whitespace-nowrap bg-white px-2 py-2 font-semibold text-[#223A66]">
                      {collab.nom}
                    </td>
                    {joursDuMois.map((j) => {
                      const abs = conges.find(
                        (c) =>
                          c.collaborateurId === collab.id &&
                          c.statut !== 'rejected' &&
                          c.dateDebut <= j.iso &&
                          c.dateFin >= j.iso,
                      )
                      return (
                        <td
                          key={j.iso}
                          title={
                            abs
                              ? `${LIBELLES_TYPE[abs.type]?.label ?? abs.type} (${abs.statut === 'approved' ? 'Validé' : 'En attente'})`
                              : ''
                          }
                          className={`h-7 min-w-[22px] border-l border-[#D3D8E0]/50 text-center ${
                            j.weekend
                              ? 'bg-[#F2F4F7]'
                              : abs
                                ? abs.statut === 'approved'
                                  ? 'bg-[#223A66] text-white'
                                  : 'bg-amber-300 text-amber-950'
                                : ''
                          }`}
                        >
                          {abs && !j.weekend ? '•' : ''}
                        </td>
                      )
                    })}
                  </tr>
                ))}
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
