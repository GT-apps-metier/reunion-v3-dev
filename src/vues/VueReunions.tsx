import { useRef, useState, type FormEvent } from 'react'
import { Calendar, CheckSquare, Mic, MicOff, Plus, Printer, Sparkles, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerAction, creerReunion, enregistrerAudit } from '../services/serviceReunions'
import {
  structurerNotesReunion,
  type ActionExtraite,
} from '../services/serviceSyntheseReunion'
import type { Collaborateur, FormatReunion, Reunion, UtilisateurSession } from '../types/reunions'

interface VueReunionsProps {
  session: UtilisateurSession
  siteId: string
  reunions: Reunion[]
  collaborateurs: Collaborateur[]
  peutAnimer: boolean
  onRafraichir: () => Promise<void>
}

interface SpeechRecognitionMinimal {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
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
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [notesEcoute, setNotesEcoute] = useState('')
  const [enEcoute, setEnEcoute] = useState(false)
  const [reussites, setReussites] = useState('')
  const [blocages, setBlocages] = useState('')
  const [sse, setSse] = useState('')
  const [ameliorations, setAmeliorations] = useState('')
  const [pointsSensibles, setPointsSensibles] = useState('')
  const [pointsRelationnels, setPointsRelationnels] = useState('')
  const [actionsExtraites, setActionsExtraites] = useState<ActionExtraite[]>([])
  const [reunionSelectionnee, setReunionSelectionnee] = useState<Reunion | null>(null)
  const recoRef = useRef<SpeechRecognitionMinimal | null>(null)

  const basculerEcoute = () => {
    if (enEcoute) {
      recoRef.current?.stop()
      setEnEcoute(false)
      return
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionMinimal
      webkitSpeechRecognition?: new () => SpeechRecognitionMinimal
    }
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!Ctor) {
      toast.error("La dictée vocale n'est pas supportée par ce navigateur (utilisez Chrome ou Edge).")
      return
    }
    const reco = new Ctor()
    reco.lang = 'fr-FR'
    reco.continuous = true
    reco.interimResults = false
    reco.onresult = (ev) => {
      let ajout = ''
      for (let i = 0; i < ev.results.length; i++) {
        if (ev.results[i]?.isFinal) ajout += `${ev.results[i][0].transcript.trim()}.\n`
      }
      if (ajout) setNotesEcoute((prev) => `${prev}${prev ? '\n' : ''}${ajout}`)
    }
    reco.onerror = (ev) => {
      setEnEcoute(false)
      const code = ev?.error
      if (code === 'not-allowed') {
        toast.error('Accès au microphone refusé par le navigateur.')
      } else if (code === 'audio-capture') {
        toast.error('Aucun microphone détecté sur ce poste.')
      } else {
        toast.error(`Dictée vocale indisponible (${code || 'navigateur'}). Vous pouvez saisir ou coller vos notes.`)
      }
    }
    reco.onend = () => setEnEcoute(false)
    recoRef.current = reco
    reco.start()
    setEnEcoute(true)
    toast.info('Écoute active (fr-FR) — parlez dans votre microphone')
  }

  const lancerSynthese = () => {
    if (!notesEcoute.trim()) {
      toast.error('Ajoutez ou dictez quelques notes avant de structurer.')
      return
    }
    const s = structurerNotesReunion(notesEcoute, collaborateurs)
    if (s.reussites.length) setReussites((p) => [p, ...s.reussites].filter(Boolean).join('\n'))
    if (s.blocages.length) setBlocages((p) => [p, ...s.blocages].filter(Boolean).join('\n'))
    if (s.sse.length) setSse((p) => [p, ...s.sse].filter(Boolean).join('\n'))
    if (s.ameliorations.length) setAmeliorations((p) => [p, ...s.ameliorations].filter(Boolean).join('\n'))
    if (s.pointsSensibles.length) setPointsSensibles((p) => [p, ...s.pointsSensibles].filter(Boolean).join('\n'))
    if (s.pointsRelationnels.length) setPointsRelationnels((p) => [p, ...s.pointsRelationnels].filter(Boolean).join('\n'))
    setActionsExtraites(s.actions)
    toast.success(`Synthèse générée : ${s.actions.length} action(s) détectée(s)`)
  }

  const gererCreation = async (e: FormEvent) => {
    e.preventDefault()
    if (!titre.trim()) return
    const cree = await creerReunion(siteId, {
      creeParId: session.id ?? null,
      titre: titre.trim(),
      format,
      description: notesEcoute.trim(),
      date,
      participantsIds: collaborateurs.filter((c) => c.actif).map((c) => c.id),
      reussites: decouperLignes(reussites),
      blocages: decouperLignes(blocages),
      pointsSensibles: decouperLignes(pointsSensibles),
      pointsRelationnels: decouperLignes(pointsRelationnels),
      sse: decouperLignes(sse),
      ameliorations: decouperLignes(ameliorations),
    })

    for (const act of actionsExtraites) {
      await creerAction(siteId, {
        reunionId: cree.id,
        description: act.description,
        responsableId: act.responsableId,
        echeance: null,
        statut: 'pending',
        priorite: 'normale',
      })
    }

    await enregistrerAudit({
      siteId,
      utilisateur: session.nom,
      role: session.role,
      action: `Création ${LIBELLES_FORMAT[format]}`,
      cible: titre.trim(),
    })
    toast.success(
      actionsExtraites.length > 0
        ? `${LIBELLES_FORMAT[format]} + ${actionsExtraites.length} action(s) enregistrés`
        : `${LIBELLES_FORMAT[format]} enregistré`,
    )
    setTitre('')
    setNotesEcoute('')
    setReussites('')
    setBlocages('')
    setSse('')
    setAmeliorations('')
    setPointsSensibles('')
    setPointsRelationnels('')
    setActionsExtraites([])
    setFormulaireOuvert(false)
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Réunions &amp; Comptes-Rendus</h1>
          <p className="text-xs text-[#5D6F8F]">
            Animation Point 15 / Com 30 · 6 thématiques GT (dont SSE &amp; Améliorations) · Assistant d&apos;écoute &amp; synthèse
          </p>
        </div>
        {peutAnimer && (
          <button
            type="button"
            onClick={() => setFormulaireOuvert((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8D001A]"
          >
            <Plus className="h-4 w-4" />
            {formulaireOuvert ? 'Fermer' : 'Nouvelle réunion / Écoute'}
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

          {/* Bloc Assistant d'écoute & Synthèse de réunion */}
          <div className="space-y-2 rounded-xl border border-[#223A66]/20 bg-[#F2F4F7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#223A66]">
                Assistant d&apos;écoute &amp; Prise de notes rapide
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={basculerEcoute}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${
                    enEcoute ? 'animate-pulse bg-[#B82F29]' : 'bg-[#223A66] hover:bg-[#1a2d50]'
                  }`}
                >
                  {enEcoute ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {enEcoute ? "Arrêter l'écoute" : 'Écouter la réunion (Micro)'}
                </button>
                <button
                  type="button"
                  onClick={lancerSynthese}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Structurer (6 thématiques + Actions)
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={notesEcoute}
              onChange={(e) => setNotesEcoute(e.target.value)}
              placeholder="Dictez la réunion ou collez vos notes brutes / compte-rendu Teams ici, puis cliquez sur « Structurer »..."
              className="w-full rounded-lg border border-[#D3D8E0] bg-white p-2.5 text-sm text-[#223A66]"
            />
            {actionsExtraites.length > 0 && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                <p className="mb-1 flex items-center gap-1.5 font-bold">
                  <CheckSquare className="h-3.5 w-3.5" />
                  {actionsExtraites.length} action(s) détectée(s) — seront créées automatiquement :
                </p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {actionsExtraites.map((a, idx) => (
                    <li key={`${a.description}-${idx}`}>
                      {a.description} {a.responsableNom ? `→ (${a.responsableNom})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Les 6 thématiques complètes GT */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-800">1. Réussites</label>
              <textarea
                rows={2}
                value={reussites}
                onChange={(e) => setReussites(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#B82F29]">2. Blocages / Irritants</label>
              <textarea
                rows={2}
                value={blocages}
                onChange={(e) => setBlocages(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-amber-800">3. SSE / Sécurité</label>
              <textarea
                rows={2}
                value={sse}
                onChange={(e) => setSse(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#223A66]">4. Améliorations continues</label>
              <textarea
                rows={2}
                value={ameliorations}
                onChange={(e) => setAmeliorations(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-orange-800">5. Points sensibles</label>
              <textarea
                rows={2}
                value={pointsSensibles}
                onChange={(e) => setPointsSensibles(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#5D6F8F]">6. Relationnel / Équipe</label>
              <textarea
                rows={2}
                value={pointsRelationnels}
                onChange={(e) => setPointsRelationnels(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] p-2 text-sm text-[#223A66]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-[#223A66] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1a2d50]"
            >
              Enregistrer le CR complet
            </button>
          </div>
        </form>
      )}

      {/* Détail complet de la réunion sélectionnée */}
      {reunionSelectionnee && (
        <div className="space-y-4 rounded-xl border-2 border-[#223A66] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <BadgeAlerte niveau="info" libelle={LIBELLES_FORMAT[reunionSelectionnee.format]} compact />
              <h2 className="mt-1 text-lg font-bold text-[#223A66]">{reunionSelectionnee.titre}</h2>
              <p className="text-xs text-[#5D6F8F]">Date : {reunionSelectionnee.date.slice(0, 10)}</p>
            </div>
            <button
              type="button"
              onClick={() => setReunionSelectionnee(null)}
              className="rounded-lg border border-[#D3D8E0] p-1.5 text-[#5D6F8F] hover:text-[#223A66]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {[
              { titre: 'Réussites', items: reunionSelectionnee.reussites, couleur: 'text-emerald-800' },
              { titre: 'Blocages', items: reunionSelectionnee.blocages, couleur: 'text-[#B82F29]' },
              { titre: 'SSE / Sécurité', items: reunionSelectionnee.sse, couleur: 'text-amber-800' },
              { titre: 'Améliorations', items: reunionSelectionnee.ameliorations, couleur: 'text-[#223A66]' },
              { titre: 'Points sensibles', items: reunionSelectionnee.pointsSensibles, couleur: 'text-orange-800' },
              { titre: 'Relationnel', items: reunionSelectionnee.pointsRelationnels, couleur: 'text-[#5D6F8F]' },
            ].map((bloc) => (
              <div key={bloc.titre} className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] p-3">
                <p className={`text-xs font-bold ${bloc.couleur}`}>{bloc.titre} ({bloc.items.length})</p>
                {bloc.items.length === 0 ? (
                  <p className="mt-1 text-[11px] text-[#5D6F8F]">RAS</p>
                ) : (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#223A66]">
                    {bloc.items.map((it, idx) => (
                      <li key={`${bloc.titre}-${idx}`}>{it}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Liste des réunions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {reunions.map((r) => (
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
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                {r.reussites.length} réussite(s)
              </span>
              <span className="rounded bg-[#B82F29]/10 px-2 py-0.5 font-semibold text-[#B82F29]">
                {r.blocages.length} blocage(s)
              </span>
              <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                {r.sse.length} SSE
              </span>
              <span className="rounded bg-[#223A66]/10 px-2 py-0.5 font-semibold text-[#223A66]">
                {r.ameliorations.length} amélio.
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
