import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Calendar,
  CheckSquare,
  ClipboardCopy,
  Download,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Timer,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import {
  archiverNote,
  creerAction,
  creerReunion,
  enregistrerAudit,
} from '../services/serviceReunions'
import {
  structurerNotesReunion,
  type ActionExtraite,
} from '../services/serviceSyntheseReunion'
import type {
  Collaborateur,
  DemandeConge,
  FormatReunion,
  NotePreReunion,
  Reunion,
  UtilisateurSession,
} from '../types/reunions'

interface VueReunionsProps {
  session: UtilisateurSession
  siteId: string
  reunions: Reunion[]
  collaborateurs: Collaborateur[]
  notes: NotePreReunion[]
  conges: DemandeConge[]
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

const DUREE_PAR_FORMAT: Record<FormatReunion, number> = {
  point_15: 15 * 60,
  com_30: 30 * 60,
  point_com: 20 * 60,
  autre: 30 * 60,
}

function decouperLignes(texte: string): string[] {
  return texte
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

type CibleDictee =
  | 'ecoute'
  | 'reussites'
  | 'blocages'
  | 'sse'
  | 'ameliorations'
  | 'pointsSensibles'
  | 'pointsRelationnels'

function formaterDateFr(valeur: string): string {
  if (!valeur) return '—'
  const iso = valeur.slice(0, 10)
  const [a, m, j] = iso.split('-')
  if (a && m && j && a.length === 4) return `${j}/${m}/${a}`
  return iso
}

function genererTitreChrono(format: FormatReunion, dateIso: string, numero: number): string {
  return `${LIBELLES_FORMAT[format]} #${numero} — ${formaterDateFr(dateIso)}`
}

function formaterChrono(secondes: number): string {
  const negatif = secondes < 0
  const abs = Math.abs(secondes)
  const mm = String(Math.floor(abs / 60)).padStart(2, '0')
  const ss = String(abs % 60).padStart(2, '0')
  return `${negatif ? '-' : ''}${mm}:${ss}`
}

export function VueReunions({
  session,
  siteId,
  reunions,
  collaborateurs,
  notes,
  conges,
  peutAnimer,
  onRafraichir,
}: VueReunionsProps) {
  const [aujourdHui] = useState(() => new Date().toISOString().slice(0, 10))
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [format, setFormat] = useState<FormatReunion>('point_15')
  const [date, setDate] = useState(aujourdHui)
  const [titreModifieManuellement, setTitreModifieManuellement] = useState(false)
  const [titre, setTitre] = useState(() =>
    genererTitreChrono('point_15', new Date().toISOString().slice(0, 10), reunions.length + 1),
  )
  const [notesEcoute, setNotesEcoute] = useState('')
  const [enEcoute, setEnEcoute] = useState(false)
  const [cibleDictee, setCibleDictee] = useState<CibleDictee>('ecoute')
  const cibleDicteeRef = useRef<CibleDictee>('ecoute')

  const definirCibleDictee = (cible: CibleDictee) => {
    cibleDicteeRef.current = cible
    setCibleDictee(cible)
  }

  // Chronomètre Live Point 15 / Com 30
  const [secondesRestantes, setSecondesRestantes] = useState<number>(DUREE_PAR_FORMAT.point_15)
  const [chronoActif, setChronoActif] = useState(false)

  // 6 thématiques GT
  const [reussites, setReussites] = useState('')
  const [blocages, setBlocages] = useState('')
  const [sse, setSse] = useState('')
  const [ameliorations, setAmeliorations] = useState('')
  const [pointsSensibles, setPointsSensibles] = useState('')
  const [pointsRelationnels, setPointsRelationnels] = useState('')
  const [actionsExtraites, setActionsExtraites] = useState<ActionExtraite[]>([])
  const [notesImporteesIds, setNotesImporteesIds] = useState<string[]>([])

  // Émargement par équipe (Chef d'équipe) croisé avec les congés validés
  const [equipeChefId, setEquipeChefId] = useState<string>('')
  const [absentsManuels, setAbsentsManuels] = useState<Record<string, boolean>>({})

  // Historique : recherche & filtre format
  const [recherche, setRecherche] = useState('')
  const [filtreFormat, setFiltreFormat] = useState<'tous' | FormatReunion>('tous')
  const [reunionSelectionnee, setReunionSelectionnee] = useState<Reunion | null>(null)
  const recoRef = useRef<SpeechRecognitionMinimal | null>(null)

  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])
  const notesActives = useMemo(() => notes.filter((n) => !n.archivee), [notes])

  /** Chefs d'équipe / Managers ayant au moins un collaborateur rattaché sur ce site */
  const chefsDEquipe = useMemo(() => {
    const ids = new Set<string>()
    for (const c of actifs) {
      if (c.chefEquipeId) ids.add(c.chefEquipeId)
      if (c.managerId) ids.add(c.managerId)
    }
    return actifs.filter((c) => ids.has(c.id))
  }, [actifs])

  /** Collaborateurs du périmètre choisi (Tout le site ou uniquement l'équipe d'un chef) */
  const actifsPerimetre = useMemo(() => {
    if (!equipeChefId) return actifs
    return actifs.filter(
      (c) =>
        c.id === equipeChefId ||
        c.chefEquipeId === equipeChefId ||
        c.managerId === equipeChefId,
    )
  }, [actifs, equipeChefId])

  const absentsCongesDate = useMemo(() => {
    const set = new Set<string>()
    for (const c of conges) {
      if (c.statut === 'approved' && c.dateDebut <= date && c.dateFin >= date) {
        set.add(c.collaborateurId)
      }
    }
    return set
  }, [conges, date])

  const participantsPresents = useMemo(
    () =>
      actifsPerimetre.filter((c) => {
        if (absentsManuels[c.id] !== undefined) return !absentsManuels[c.id]
        return !absentsCongesDate.has(c.id)
      }),
    [actifsPerimetre, absentsManuels, absentsCongesDate],
  )

  const tauxPresence =
    actifsPerimetre.length > 0
      ? Math.round((participantsPresents.length / actifsPerimetre.length) * 100)
      : 100

  // Tick du chronomètre
  useEffect(() => {
    if (!chronoActif) return
    const id = setInterval(() => {
      setSecondesRestantes((s) => s - 1)
    }, 1000)
    return () => clearInterval(id)
  }, [chronoActif])

  const changerFormat = (f: FormatReunion) => {
    setFormat(f)
    setChronoActif(false)
    setSecondesRestantes(DUREE_PAR_FORMAT[f])
    if (!titreModifieManuellement) {
      setTitre(genererTitreChrono(f, date, reunions.length + 1))
    }
  }

  const changerDate = (nouvelleDate: string) => {
    setDate(nouvelleDate)
    if (!titreModifieManuellement) {
      setTitre(genererTitreChrono(format, nouvelleDate, reunions.length + 1))
    }
  }

  // KPIs d'animation
  const moisCourant = aujourdHui.slice(0, 7)
  const reunionsCeMois = useMemo(
    () => reunions.filter((r) => r.date.startsWith(moisCourant)).length,
    [reunions, moisCourant],
  )

  const reunionsFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return reunions.filter((r) => {
      if (filtreFormat !== 'tous' && r.format !== filtreFormat) return false
      if (!q) return true
      const tout = [
        r.titre,
        r.date,
        ...r.reussites,
        ...r.blocages,
        ...r.sse,
        ...r.ameliorations,
        ...r.pointsSensibles,
        ...r.pointsRelationnels,
      ]
        .join(' ')
        .toLowerCase()
      return tout.includes(q)
    })
  }, [reunions, filtreFormat, recherche])

  const ajouterTexteDictee = (cible: CibleDictee, texte: string) => {
    const ajouter = (prev: string) => `${prev}${prev ? '\n' : ''}${texte}`
    switch (cible) {
      case 'reussites':
        setReussites(ajouter)
        break
      case 'blocages':
        setBlocages(ajouter)
        break
      case 'sse':
        setSse(ajouter)
        break
      case 'ameliorations':
        setAmeliorations(ajouter)
        break
      case 'pointsSensibles':
        setPointsSensibles(ajouter)
        break
      case 'pointsRelationnels':
        setPointsRelationnels(ajouter)
        break
      default:
        setNotesEcoute(ajouter)
    }
  }

  const basculerEcoute = (cibleDemandee?: CibleDictee) => {
    if (cibleDemandee) {
      definirCibleDictee(cibleDemandee)
      // Si déjà en écoute sur une autre case, on bascule simplement la cible sans couper le micro !
      if (enEcoute && cibleDemandee !== cibleDictee) {
        toast.info('Dictée basculée sur cette rubrique')
        return
      }
    }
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
        if (ev.results[i]?.isFinal) ajout += `${ev.results[i][0].transcript.trim()}`
      }
      if (ajout.trim()) {
        ajouterTexteDictee(cibleDicteeRef.current, ajout.trim())
      }
    }
    reco.onerror = (ev) => {
      setEnEcoute(false)
      const code = ev?.error
      if (code === 'not-allowed') toast.error('Accès au microphone refusé par le navigateur.')
      else if (code === 'audio-capture') toast.error('Aucun microphone détecté sur ce poste.')
      else toast.error(`Dictée vocale indisponible (${code || 'navigateur'}).`)
    }
    reco.onend = () => setEnEcoute(false)
    recoRef.current = reco
    reco.start()
    setEnEcoute(true)
    toast.info('Micro actif (fr-FR) — cliquez dans n’importe quelle case pour y dicter directement')
  }

  /** Importe automatiquement les notes pré-réunion dans les 6 thématiques GT */
  const importerNotesPreReunion = () => {
    if (notesActives.length === 0) {
      toast.info('Aucune note pré-réunion active à importer.')
      return
    }
    const ajSse: string[] = []
    const ajBloc: string[] = []
    const ajAmel: string[] = []
    const ajSens: string[] = []
    const ajRel: string[] = []

    for (const n of notesActives) {
      const ligne = n.contenu ? `${n.titre} — ${n.contenu}` : n.titre
      if (n.titre.startsWith('[SSE]')) ajSse.push(ligne.replace(/^\[SSE\]\s*/, ''))
      else if (n.titre.startsWith('[BLOCAGE]')) ajBloc.push(ligne.replace(/^\[BLOCAGE\]\s*/, ''))
      else if (n.titre.startsWith('[IDEE]')) ajAmel.push(ligne.replace(/^\[IDEE\]\s*/, ''))
      else if (n.titre.startsWith('[URGENT]')) ajSens.push(ligne.replace(/^\[URGENT\]\s*/, ''))
      else ajRel.push(ligne.replace(/^\[INFO\]\s*/, ''))
    }

    if (ajSse.length) setSse((p) => [p, ...ajSse].filter(Boolean).join('\n'))
    if (ajBloc.length) setBlocages((p) => [p, ...ajBloc].filter(Boolean).join('\n'))
    if (ajAmel.length) setAmeliorations((p) => [p, ...ajAmel].filter(Boolean).join('\n'))
    if (ajSens.length) setPointsSensibles((p) => [p, ...ajSens].filter(Boolean).join('\n'))
    if (ajRel.length) setPointsRelationnels((p) => [p, ...ajRel].filter(Boolean).join('\n'))
    setNotesImporteesIds(notesActives.map((n) => n.id))
    toast.success(`${notesActives.length} note(s) pré-réunion importée(s) dans les thématiques GT`)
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

  const copierCompteRenduTeams = async (r: Reunion) => {
    const sections = [
      { titre: '✅ Réussites', items: r.reussites },
      { titre: '🚧 Blocages', items: r.blocages },
      { titre: '🦺 SSE / Sécurité', items: r.sse },
      { titre: '💡 Améliorations continues', items: r.ameliorations },
      { titre: '⚠️ Points sensibles', items: r.pointsSensibles },
      { titre: '🤝 Relationnel', items: r.pointsRelationnels },
    ].filter((s) => s.items.length > 0)

    const texte = [
      `📋 COMPTE-RENDU — ${LIBELLES_FORMAT[r.format]} : ${r.titre}`,
      `📅 Date : ${formaterDateFr(r.date)} · 👥 Présents : ${r.participantsIds.length}`,
      '',
      ...sections.flatMap((s) => [s.titre, ...s.items.map((i) => `  • ${i}`), '']),
    ].join('\n')

    await navigator.clipboard.writeText(texte)
    toast.success('Compte-rendu copié — prêt à coller dans Teams ou par mail')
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
      participantsIds: participantsPresents.map((c) => c.id),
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

    for (const noteId of notesImporteesIds) {
      await archiverNote(siteId, noteId, true)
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
    setTitre(genererTitreChrono(format, date, reunions.length + 2))
    setTitreModifieManuellement(false)
    setNotesEcoute('')
    setReussites('')
    setBlocages('')
    setSse('')
    setAmeliorations('')
    setPointsSensibles('')
    setPointsRelationnels('')
    setActionsExtraites([])
    setNotesImporteesIds([])
    setAbsentsManuels({})
    setChronoActif(false)
    setFormulaireOuvert(false)
    await onRafraichir()
  }

  const dureeTotale = DUREE_PAR_FORMAT[format]
  const pctChrono = Math.max(0, Math.min(100, Math.round((secondesRestantes / dureeTotale) * 100)))
  const chronoUrgent = secondesRestantes <= 180 && secondesRestantes > 0
  const chronoDepasse = secondesRestantes <= 0

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Réunions &amp; Comptes-Rendus</h1>
          <p className="text-xs text-[#5D6F8F]">
            Studio d&apos;animation Point 15 / Com 30 · Chronomètre live · Émargement &amp; Diffusion Teams
          </p>
        </div>
        {peutAnimer && (
          <button
            type="button"
            onClick={() => setFormulaireOuvert((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8D001A]"
          >
            <Plus className="h-4 w-4" />
            {formulaireOuvert ? 'Fermer le studio' : 'Animer une réunion'}
          </button>
        )}
      </div>

      {/* KPIs d'animation */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Réunions ce mois</p>
          <p className="mt-1 text-2xl font-bold text-[#223A66]">{reunionsCeMois}</p>
        </div>
        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Total archivées</p>
          <p className="mt-1 text-2xl font-bold text-[#223A66]">{reunions.length}</p>
        </div>
        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Notes pré-réunion prêtes</p>
          <p className="mt-1 text-2xl font-bold text-[#B82F29]">{notesActives.length}</p>
        </div>
      </div>

      {/* Studio d'animation Point 15 / Com 30 */}
      {formulaireOuvert && peutAnimer && (
        <form
          onSubmit={gererCreation}
          className="space-y-4 rounded-2xl border border-[#223A66]/30 bg-white p-5 shadow-sm"
        >
          {/* Barre Chrono Live + Import Notes */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] p-3">
            <div className="flex items-center gap-3">
              <Timer
                className={`h-5 w-5 ${
                  chronoDepasse ? 'text-[#B82F29]' : chronoUrgent ? 'text-amber-600' : 'text-[#223A66]'
                }`}
              />
              <div>
                <p
                  className={`font-mono text-lg font-extrabold leading-none ${
                    chronoDepasse ? 'text-[#B82F29]' : chronoUrgent ? 'text-amber-600' : 'text-[#223A66]'
                  }`}
                >
                  {formaterChrono(secondesRestantes)}
                </p>
                <p className="text-[10px] font-semibold text-[#5D6F8F]">
                  Chrono {LIBELLES_FORMAT[format]}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setChronoActif((v) => !v)}
                  className="rounded-lg bg-[#223A66] p-1.5 text-white hover:bg-[#1a2d50]"
                  title={chronoActif ? 'Pause' : 'Démarrer'}
                >
                  {chronoActif ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChronoActif(false)
                    setSecondesRestantes(DUREE_PAR_FORMAT[format])
                  }}
                  className="rounded-lg border border-[#D3D8E0] bg-white p-1.5 text-[#223A66] hover:bg-[#F2F4F7]"
                  title="Réinitialiser"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {notesActives.length > 0 && (
                <button
                  type="button"
                  onClick={importerNotesPreReunion}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Importer {notesActives.length} note(s) pré-réunion
                </button>
              )}
              <button
                type="button"
                onClick={() => basculerEcoute()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${
                  enEcoute ? 'animate-pulse bg-[#B82F29]' : 'bg-[#223A66] hover:bg-[#1a2d50]'
                }`}
              >
                {enEcoute ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {enEcoute ? 'Arrêter micro' : 'Dicter au micro'}
              </button>
              <button
                type="button"
                onClick={lancerSynthese}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#223A66] bg-white px-3 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#223A66] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Structurer auto
              </button>
            </div>
          </div>

          {/* Barre de progression du chrono */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#D3D8E0]/60">
            <div
              className={`h-full transition-all duration-500 ${
                chronoDepasse ? 'bg-[#B82F29]' : chronoUrgent ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
              style={{ width: `${pctChrono}%` }}
            />
          </div>

          {/* Métadonnées de la réunion */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              required
              value={titre}
              onChange={(e) => {
                setTitre(e.target.value)
                setTitreModifieManuellement(true)
              }}
              placeholder="Titre de la réunion..."
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm font-semibold text-[#223A66] md:col-span-2"
            />
            <select
              value={format}
              onChange={(e) => changerFormat(e.target.value as FormatReunion)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm font-semibold text-[#223A66]"
            >
              <option value="point_15">Point 15 (15 min)</option>
              <option value="com_30">Com 30 (30 min)</option>
              <option value="point_com">Point Com (20 min)</option>
              <option value="autre">Autre réunion</option>
            </select>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => changerDate(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
            />
          </div>

          {/* Émargement intelligent par Équipe (Chef d'équipe) croisé avec les congés */}
          {actifs.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#223A66]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Émargement ({participantsPresents.length}/{actifsPerimetre.length} présents · {tauxPresence}%)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {chefsDEquipe.length > 0 && (
                    <select
                      value={equipeChefId}
                      onChange={(e) => setEquipeChefId(e.target.value)}
                      aria-label="Filtrer l'émargement par équipe"
                      className="rounded-lg border border-[#D3D8E0] bg-white px-2 py-1 text-[11px] font-semibold text-[#223A66]"
                    >
                      <option value="">Tout le site ({actifs.length})</option>
                      {chefsDEquipe.map((chef) => (
                        <option key={chef.id} value={chef.id}>
                          Équipe de {chef.nom}
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="text-[11px] font-normal text-[#5D6F8F]">
                    Congés du {formaterDateFr(date)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {actifsPerimetre.map((c) => {
                  const enConge = absentsCongesDate.has(c.id)
                  const present =
                    absentsManuels[c.id] !== undefined ? !absentsManuels[c.id] : !enConge
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setAbsentsManuels((prev) => ({ ...prev, [c.id]: present }))
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        present
                          ? 'bg-[#223A66] text-white'
                          : enConge
                            ? 'bg-amber-100 text-amber-800 line-through'
                            : 'bg-white text-[#5D6F8F] line-through border border-[#D3D8E0]'
                      }`}
                    >
                      {c.nom}
                      {enConge ? ' (Congé)' : ''}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Zone d'écoute / prise de notes libre */}
          <textarea
            rows={2}
            value={notesEcoute}
            onFocus={() => definirCibleDictee('ecoute')}
            onChange={(e) => setNotesEcoute(e.target.value)}
            placeholder="Zone d'écoute libre (dictez ou saisissez en vrac puis cliquez sur « Structurer auto »)..."
            className={`w-full rounded-lg border p-2.5 text-sm text-[#223A66] transition ${
              enEcoute && cibleDictee === 'ecoute'
                ? 'border-[#B82F29] bg-[#B82F29]/5 ring-2 ring-[#B82F29]/25'
                : 'border-[#D3D8E0] bg-[#F2F4F7]/40'
            }`}
          />

          {/* 6 Thématiques GT avec dictée ciblée au clic */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(
              [
                { id: 'reussites', label: '✅ Réussites', val: reussites, set: setReussites },
                { id: 'blocages', label: '🚧 Blocages', val: blocages, set: setBlocages },
                { id: 'sse', label: '🦺 SSE / Sécurité', val: sse, set: setSse },
                { id: 'ameliorations', label: '💡 Améliorations continues', val: ameliorations, set: setAmeliorations },
                { id: 'pointsSensibles', label: '⚠️ Points sensibles', val: pointsSensibles, set: setPointsSensibles },
                { id: 'pointsRelationnels', label: '🤝 Relationnel', val: pointsRelationnels, set: setPointsRelationnels },
              ] as const
            ).map((bloc) => {
              const dicteeIci = enEcoute && cibleDictee === bloc.id
              return (
                <div key={bloc.id}>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-bold text-[#223A66]">{bloc.label}</label>
                    <button
                      type="button"
                      onClick={() => basculerEcoute(bloc.id)}
                      title={dicteeIci ? 'Arrêter la dictée' : `Dicter directement dans ${bloc.label}`}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
                        dicteeIci
                          ? 'animate-pulse bg-[#B82F29] text-white'
                          : 'bg-[#F2F4F7] text-[#5D6F8F] hover:bg-[#223A66] hover:text-white'
                      }`}
                    >
                      {dicteeIci ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      {dicteeIci ? 'Écoute...' : 'Dicter'}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={bloc.val}
                    onFocus={() => definirCibleDictee(bloc.id)}
                    onChange={(e) => bloc.set(e.target.value)}
                    placeholder="1 point par ligne (ou cliquez Dicter)..."
                    className={`w-full rounded-lg border p-2 text-xs text-[#223A66] transition ${
                      dicteeIci
                        ? 'border-[#B82F29] bg-[#B82F29]/5 ring-2 ring-[#B82F29]/25'
                        : 'border-[#D3D8E0]'
                    }`}
                  />
                </div>
              )
            })}
          </div>

          {actionsExtraites.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-bold">
                <CheckSquare className="mr-1 inline h-3.5 w-3.5" />
                {actionsExtraites.length} action(s) seront automatiquement créées dans le Plan d&apos;actions :
              </p>
              <ul className="mt-1 list-disc pl-5">
                {actionsExtraites.map((a, idx) => (
                  <li key={idx}>{a.description}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormulaireOuvert(false)}
              className="rounded-lg border border-[#D3D8E0] px-4 py-2 text-xs font-semibold text-[#223A66]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#B82F29] px-5 py-2 text-xs font-bold text-white hover:bg-[#8D001A]"
            >
              Publier le Compte-Rendu
            </button>
          </div>
        </form>
      )}

      {/* Recherche & Filtres sur l'historique */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5D6F8F]" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un mot-clé dans tout l'historique des CR..."
            className="w-full rounded-lg border border-[#D3D8E0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#223A66]"
          />
        </div>
        {(['tous', 'point_15', 'com_30', 'point_com'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFiltreFormat(f)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filtreFormat === f
                ? 'bg-[#223A66] text-white'
                : 'border border-[#D3D8E0] bg-white text-[#223A66] hover:bg-[#F2F4F7]'
            }`}
          >
            {f === 'tous' ? 'Tous' : LIBELLES_FORMAT[f]}
          </button>
        ))}
      </div>

      {/* Liste des comptes-rendus */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {reunionsFiltrees.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
            Aucun compte-rendu trouvé dans ce filtre.
          </div>
        ) : (
          reunionsFiltrees.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs transition hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-md bg-[#223A66]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#223A66]">
                      {LIBELLES_FORMAT[r.format]}
                    </span>
                    <h3 className="mt-1 text-sm font-bold text-[#223A66]">{r.titre}</h3>
                  </div>
                  <BadgeAlerte niveau="info" libelle={formaterDateFr(r.date)} compact />
                </div>

                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#5D6F8F]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" /> {r.participantsIds.length} présent(s)
                  </span>
                  {r.sse.length > 0 && <span>· 🦺 {r.sse.length} SSE</span>}
                  {r.blocages.length > 0 && <span>· 🚧 {r.blocages.length} blocage(s)</span>}
                  {r.reussites.length > 0 && <span>· ✅ {r.reussites.length} réussite(s)</span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F2F4F7] pt-2.5">
                <button
                  type="button"
                  onClick={() => void copierCompteRenduTeams(r)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F2F4F7] px-2.5 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#223A66] hover:text-white"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copier Teams
                </button>
                <button
                  type="button"
                  onClick={() => setReunionSelectionnee(r)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Ouvrir / PDF
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modale de lecture & impression PDF */}
      {reunionSelectionnee && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setReunionSelectionnee(null)}
        >
          <div
            className="gt-zone-impression max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D3D8E0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#D3D8E0] pb-4">
              <div>
                <span className="rounded-md bg-[#B82F29] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  {LIBELLES_FORMAT[reunionSelectionnee.format]}
                </span>
                <h2 className="mt-1 text-lg font-bold text-[#223A66]">{reunionSelectionnee.titre}</h2>
                <p className="text-xs text-[#5D6F8F]">
                  Date : {formaterDateFr(reunionSelectionnee.date)} · {reunionSelectionnee.participantsIds.length} présent(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copierCompteRenduTeams(reunionSelectionnee)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D3D8E0] px-3 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#F2F4F7]"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Teams
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReunionSelectionnee(null)}
                  className="rounded-lg p-1.5 text-[#5D6F8F] hover:bg-[#F2F4F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { titre: '✅ Réussites', items: reunionSelectionnee.reussites },
                { titre: '🚧 Blocages', items: reunionSelectionnee.blocages },
                { titre: '🦺 SSE / Sécurité', items: reunionSelectionnee.sse },
                { titre: '💡 Améliorations continues', items: reunionSelectionnee.ameliorations },
                { titre: '⚠️ Points sensibles', items: reunionSelectionnee.pointsSensibles },
                { titre: '🤝 Relationnel', items: reunionSelectionnee.pointsRelationnels },
              ].map((sec) => (
                <div key={sec.titre} className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/50 p-3">
                  <h3 className="text-xs font-bold text-[#223A66]">{sec.titre}</h3>
                  {sec.items.length === 0 ? (
                    <p className="mt-1 text-xs text-[#5D6F8F]">RAS</p>
                  ) : (
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#223A66]">
                      {sec.items.map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
