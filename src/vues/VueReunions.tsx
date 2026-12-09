import { useState, type FormEvent } from 'react'
import { Calendar, Plus, Printer, Users } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerReunion, enregistrerAudit } from '../services/serviceReunions'
import type { Collaborateur, FormatReunion, Reunion, UtilisateurSession } from '../types/reunions'

interface VueReunionsProps {
  session: UtilisateurSession
  siteId: string
  reunions: Reunion[]
  collaborateurs: Collaborateur[]
  peutAnimer: boolean
  onRafraichir: () => Promise<void>
}

const LIBELLES_FORMAT: Record<FormatReunion, string> = {
  point_15: 'Point 15',
  com_30: 'Com 30',
  point_com: 'Point Com',
  autre: 'Réunion',
}

function decouperLignes(texte: string): string[] {
  return texte
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

export function VueReunions({
  session,
  siteId,
  reunions,
  collaborateurs,
  peutAnimer,
  onRafraichir,
}: VueReunionsProps) {
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [titre, setTitre] = useState('')
  const [format, setFormat] = useState<FormatReunion>('point_15')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [reussites, setReussites] = useState('')
  const [blocages, setBlocages] = useState('')
  const [sse, setSse] = useState('')
  const [ameliorations, setAmeliorations] = useState('')
  const [reunionSelectionnee, setReunionSelectionnee] = useState<Reunion | null>(null)

  const gererCreation = async (e: FormEvent) => {
    e.preventDefault()
    if (!titre.trim()) return
    await creerReunion(siteId, {
      creeParId: session.id ?? null,
      titre: titre.trim(),
      format,
      description: '',
      date,
      participantsIds: collaborateurs.filter((c) => c.actif).map((c) => c.id),
      reussites: decouperLignes(reussites),
      blocages: decouperLignes(blocages),
      pointsSensibles: [],
      pointsRelationnels: [],
      sse: decouperLignes(sse),
      ameliorations: decouperLignes(ameliorations),
    })
    await enregistrerAudit({
      siteId,
      utilisateur: session.nom,
      role: session.role,
      action: `Création ${LIBELLES_FORMAT[format]}`,
      cible: titre.trim(),
    })
    toast.success(`${LIBELLES_FORMAT[format]} enregistré`)
    setTitre('')
    setReussites('')
    setBlocages('')
    setSse('')
    setAmeliorations('')
    setFormulaireOuvert(false)
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Réunions &amp; Comptes-Rendus</h1>
          <p className="text-xs text-[#5D6F8F]">
            Animation Point 15, Com 30 et Points Com — historique complet du site
          </p>
        </div>
        {peutAnimer && (
          <button
            type="button"
            onClick={() => setFormulaireOuvert((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8D001A]"
          >
            <Plus className="h-4 w-4" />
            {formulaireOuvert ? 'Fermer' : 'Nouvelle réunion'}
          </button>
        )}
      </div>

      {formulaireOuvert && (
        <form
          onSubmit={gererCreation}
          className="space-y-4 rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Titre (ex. Point 15 Quai Nord — S50)"
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] focus:border-[#223A66] focus:outline-none md:col-span-2"
            />
            <div className="flex gap-2">
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as FormatReunion)}
                className="flex-1 rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm font-semibold text-[#223A66]"
              >
                <option value="point_15">Point 15</option>
                <option value="com_30">Com 30</option>
                <option value="point_com">Point Com</option>
                <option value="autre">Autre</option>
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-800">
                Réussites (1 par ligne)
              </label>
              <textarea
                rows={3}
                value={reussites}
                onChange={(e) => setReussites(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#B82F29]">
                Blocages / Irritants (1 par ligne)
              </label>
              <textarea
                rows={3}
                value={blocages}
                onChange={(e) => setBlocages(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-amber-800">
                Points SSE / Sécurité (1 par ligne)
              </label>
              <textarea
                rows={2}
                value={sse}
                onChange={(e) => setSse(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#223A66]">
                Améliorations continues (1 par ligne)
              </label>
              <textarea
                rows={2}
                value={ameliorations}
                onChange={(e) => setAmeliorations(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-[#223A66] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1a2d50]"
            >
              Enregistrer le CR
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {reunions.length === 0 ? (
          <div className="col-span-full rounded-xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
            Aucune réunion enregistrée pour ce site. Créez votre premier Point 15 ou importez vos
            données Supabase.
          </div>
        ) : (
          reunions.map((r) => (
            <div
              key={r.id}
              onClick={() => setReunionSelectionnee(r)}
              className={`cursor-pointer rounded-xl border bg-white p-4 shadow-xs transition ${
                reunionSelectionnee?.id === r.id
                  ? 'border-[#223A66] ring-1 ring-[#223A66]'
                  : 'border-[#D3D8E0] hover:border-[#5D6F8F]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <BadgeAlerte niveau="info" libelle={LIBELLES_FORMAT[r.format]} compact />
                  <h3 className="mt-1.5 text-base font-bold text-[#223A66]">{r.titre}</h3>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.print()
                  }}
                  title="Imprimer / Exporter PDF"
                  className="rounded-lg border border-[#D3D8E0] p-1.5 text-[#5D6F8F] hover:text-[#223A66]"
                >
                  <Printer className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-4 text-xs text-[#5D6F8F]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {r.date.slice(0, 10)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {r.participantsIds.length} participant(s)
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                  {r.reussites.length} réussite(s)
                </span>
                <span className="rounded bg-[#B82F29]/10 px-2 py-0.5 font-semibold text-[#B82F29]">
                  {r.blocages.length} blocage(s)
                </span>
                <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                  {r.sse.length} SSE
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
