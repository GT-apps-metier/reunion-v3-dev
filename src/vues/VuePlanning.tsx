import { useState, type FormEvent } from 'react'
import { CheckCircle2, FileText, Plus, ShieldAlert, Upload, Users } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerPermanence, majRituelSse } from '../services/serviceReunions'
import type { Collaborateur, DemandeConge, PermanenceHebdo } from '../types/reunions'

interface VuePlanningProps {
  siteId: string
  permanences: PermanenceHebdo[]
  collaborateurs: Collaborateur[]
  conges: DemandeConge[]
  peutEditer: boolean
  onRafraichir: () => Promise<void>
}

const THEMES_SSE_SUGGERES = [
  'Coactivité piétons / chariots',
  'Port des EPI obligatoires',
  'Mise à quai & calage remorques',
  'Gestes & postures / manutention',
  'Incendie & issues de secours',
  'Tri des déchets & environnement',
]

function estEnCongeCetteSemaine(
  collaborateurId: string,
  semaineDebut: string,
  conges: DemandeConge[],
): boolean {
  if (!semaineDebut) return false
  const debut = new Date(semaineDebut)
  const fin = new Date(debut)
  fin.setDate(debut.getDate() + 6)
  const finStr = fin.toISOString().slice(0, 10)
  return conges.some(
    (c) =>
      c.collaborateurId === collaborateurId &&
      c.statut === 'approved' &&
      c.dateDebut <= finStr &&
      c.dateFin >= semaineDebut,
  )
}

/**
 * Rituels & Causeries SSE — Préparation PDF, diffusion, et feuille de présence 1-clic.
 */
export function VuePlanning({
  siteId,
  permanences,
  collaborateurs,
  conges,
  peutEditer,
  onRafraichir,
}: VuePlanningProps) {
  const [semaineDebut, setSemaineDebut] = useState('')
  const [responsableId, setResponsableId] = useState('')
  const [themeSse, setThemeSse] = useState('')
  const [notes, setNotes] = useState('')
  const [fichierPdf, setFichierPdf] = useState<File | null>(null)

  const actifs = collaborateurs.filter((c) => c.actif)

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!semaineDebut) return
    await creerPermanence(siteId, {
      semaineDebut,
      responsableId: responsableId || null,
      themeSse: themeSse.trim() || 'Quart d’heure sécurité',
      notes: notes.trim(),
      fichierPdf,
    })
    toast.success('Causerie SSE préparée')
    setThemeSse('')
    setNotes('')
    setFichierPdf(null)
    await onRafraichir()
  }

  const basculerPresence = async (rituel: PermanenceHebdo, collabId: string) => {
    if (!peutEditer) return
    const estAbsent = rituel.absentsIds.includes(collabId)
    const nouveauxAbsents = estAbsent
      ? rituel.absentsIds.filter((id) => id !== collabId)
      : [...rituel.absentsIds, collabId]
    await majRituelSse(siteId, rituel.id, { absentsIds: nouveauxAbsents })
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">Rituels &amp; Causeries SSE</h1>
        <p className="text-xs text-[#5D6F8F]">
          Préparez vos quarts d&apos;heure sécurité (PDF de diffusion), vérifiez les congés de
          l&apos;animateur et pointez les présences en 1 clic (tous présents par défaut).
        </p>
      </div>

      {peutEditer && (
        <form
          onSubmit={gererAjout}
          className="space-y-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
        >
          <div className="flex flex-wrap gap-1.5">
            {THEMES_SSE_SUGGERES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setThemeSse(t)}
                className="rounded-full border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1 text-[11px] font-semibold text-[#223A66] hover:border-[#223A66]"
              >
                + {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <input
              type="date"
              required
              value={semaineDebut}
              onChange={(e) => setSemaineDebut(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
            />
            <input
              required
              value={themeSse}
              onChange={(e) => setThemeSse(e.target.value)}
              placeholder="Thème de la causerie SSE..."
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-4"
            />
            <select
              value={responsableId}
              onChange={(e) => setResponsableId(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-3"
            >
              <option value="">Animateur prévu...</option>
              {actifs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#223A66]/40 bg-[#F2F4F7] px-2.5 py-2 text-xs font-semibold text-[#223A66] hover:bg-white md:col-span-3">
              <Upload className="h-4 w-4 text-[#B82F29]" />
              <span className="truncate">{fichierPdf ? fichierPdf.name : 'Joindre PDF SSE'}</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setFichierPdf(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Points de vigilance / questions à poser à l'équipe..."
              className="flex-1 rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
            >
              <Plus className="h-4 w-4" />
              Préparer la causerie
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {permanences.map((p) => {
          const resp = collaborateurs.find((c) => c.id === p.responsableId)
          const animateurAbsent =
            Boolean(p.responsableId) &&
            estEnCongeCetteSemaine(p.responsableId!, p.semaineDebut, conges)
          const nbPresents = actifs.filter(
            (c) =>
              !p.absentsIds.includes(c.id) &&
              !estEnCongeCetteSemaine(c.id, p.semaineDebut, conges),
          ).length

          return (
            <div
              key={p.id}
              className="space-y-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-[#B82F29]" />
                    <h3 className="text-sm font-bold text-[#223A66]">
                      Semaine du {p.semaineDebut} — {p.themeSse || 'Causerie SSE / Permanence'}
                    </h3>
                    <BadgeAlerte
                      niveau={p.statutRituel === 'anime' ? 'conforme' : 'info'}
                      libelle={p.statutRituel === 'anime' ? 'Animé' : 'À animer'}
                      compact
                    />
                    {animateurAbsent && (
                      <BadgeAlerte niveau="critique" libelle="Animateur en congé !" compact />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#5D6F8F]">
                    Animateur : <strong>{resp?.nom ?? 'Non assigné'}</strong>
                    {p.notes ? ` · ${p.notes}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {p.supportPdfUrl && (
                    <a
                      href={p.supportPdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Projeter le PDF
                    </a>
                  )}
                  {peutEditer && p.statutRituel !== 'anime' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await majRituelSse(siteId, p.id, { statutRituel: 'anime' })
                        toast.success('Causerie SSE marquée comme animée')
                        await onRafraichir()
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Valider causerie
                    </button>
                  )}
                </div>
              </div>

              {/* Feuille de présence 1-clic (tous présents en vert par défaut, clic = absent rouge) */}
              {actifs.length > 0 && (
                <div className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#223A66]">
                    <Users className="h-3.5 w-3.5" />
                    Émargement ({nbPresents}/{actifs.length} présents) — cliquez pour basculer
                    Présent / Absent :
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {actifs.map((c) => {
                      const enConge = estEnCongeCetteSemaine(c.id, p.semaineDebut, conges)
                      const absentManuel = p.absentsIds.includes(c.id)
                      const estAbsent = enConge || absentManuel
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={!peutEditer || enConge}
                          onClick={() => basculerPresence(p, c.id)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                            estAbsent
                              ? 'border-[#B82F29]/40 bg-[#B82F29]/15 text-[#B82F29]'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          {c.nom} {enConge ? '(Congé)' : estAbsent ? '(Absent)' : '✓'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
