import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRightCircle,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { creerHumeur, creerNote } from '../services/serviceReunions'
import type { HumeurEquipe, UtilisateurSession } from '../types/reunions'

interface VueHumeurProps {
  session: UtilisateurSession
  siteId: string
  humeurs: HumeurEquipe[]
  onRafraichir: () => Promise<void>
}

interface ConfigScore {
  valeur: 1 | 2 | 3 | 4 | 5
  emoji: string
  libelle: string
  description: string
  couleur: string
  barre: string
  actifClasse: string
}

const SCORES: ConfigScore[] = [
  {
    valeur: 1,
    emoji: '😫',
    libelle: 'Tendu',
    description: 'Journée difficile',
    couleur: 'text-[#B82F29]',
    barre: 'bg-[#B82F29]',
    actifClasse: 'border-[#B82F29] bg-[#B82F29]/10 ring-2 ring-[#B82F29]/25',
  },
  {
    valeur: 2,
    emoji: '😕',
    libelle: 'Fatigué',
    description: 'Un peu dur',
    couleur: 'text-orange-600',
    barre: 'bg-orange-500',
    actifClasse: 'border-orange-500 bg-orange-50 ring-2 ring-orange-500/25',
  },
  {
    valeur: 3,
    emoji: '😐',
    libelle: 'Neutre',
    description: 'Journée classique',
    couleur: 'text-amber-600',
    barre: 'bg-amber-400',
    actifClasse: 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/25',
  },
  {
    valeur: 4,
    emoji: '🙂',
    libelle: 'Bien',
    description: 'Bonne dynamique',
    couleur: 'text-emerald-600',
    barre: 'bg-emerald-500',
    actifClasse: 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/25',
  },
  {
    valeur: 5,
    emoji: '🤩',
    libelle: 'Top',
    description: 'Excellente journée',
    couleur: 'text-[#223A66]',
    barre: 'bg-[#223A66]',
    actifClasse: 'border-[#223A66] bg-[#223A66]/10 ring-2 ring-[#223A66]/25',
  },
]

const TAGS_CONTEXTE = [
  { code: 'CHARGE', label: 'Charge de travail' },
  { code: 'AMBIANCE', label: 'Ambiance équipe' },
  { code: 'MATERIEL', label: 'Matériel / Engins' },
  { code: 'SECURITE', label: 'Sécurité / SSE' },
  { code: 'ORGA', label: 'Organisation' },
  { code: 'REUSSITE', label: 'Fierté / Réussite' },
] as const

function extraireTagHumeur(commentaire?: string): { tag: string | null; texte: string } {
  if (!commentaire) return { tag: null, texte: '' }
  const match = commentaire.match(/^\[([A-Z]+)\]\s*(.*)$/)
  if (!match) return { tag: null, texte: commentaire }
  const found = TAGS_CONTEXTE.find((t) => t.code === match[1])
  if (!found) return { tag: null, texte: commentaire }
  return { tag: found.label, texte: match[2] || '' }
}

export function VueHumeur({ session, siteId, humeurs, onRafraichir }: VueHumeurProps) {
  const [score, setScore] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [tagSelectionne, setTagSelectionne] = useState<string>('')
  const [commentaire, setCommentaire] = useState('')
  const [modeBorne, setModeBorne] = useState(false)
  const [merciBorne, setMerciBorne] = useState(false)
  const [filtreScore, setFiltreScore] = useState<number>(0)

  const stats = useMemo(() => {
    const recents = humeurs.slice(0, 10)
    const precedents = humeurs.slice(10, 20)
    const moyenneRecente =
      recents.length > 0
        ? Number((recents.reduce((acc, h) => acc + h.score, 0) / recents.length).toFixed(1))
        : null
    const moyennePrecedente =
      precedents.length > 0
        ? Number((precedents.reduce((acc, h) => acc + h.score, 0) / precedents.length).toFixed(1))
        : null
    const delta =
      moyenneRecente !== null && moyennePrecedente !== null
        ? Number((moyenneRecente - moyennePrecedente).toFixed(1))
        : null

    const satisfaits = humeurs.filter((h) => h.score >= 4).length
    const tauxSatisfaction = humeurs.length > 0 ? Math.round((satisfaits / humeurs.length) * 100) : 0

    // Répartition 1..5
    const repartition = SCORES.map((s) => {
      const nb = humeurs.filter((h) => h.score === s.valeur).length
      const pct = humeurs.length > 0 ? Math.round((nb / humeurs.length) * 100) : 0
      return { ...s, nb, pct }
    }).reverse()

    // Facteur n°1 cité dans les 20 derniers retours
    const compteurTags = new Map<string, number>()
    for (const h of humeurs.slice(0, 20)) {
      const { tag } = extraireTagHumeur(h.commentaire)
      if (tag) compteurTags.set(tag, (compteurTags.get(tag) ?? 0) + 1)
    }
    let topTag: { label: string; nb: number } | null = null
    for (const [label, nb] of compteurTags.entries()) {
      if (!topTag || nb > topTag.nb) topTag = { label, nb }
    }

    // Données courbe d'évolution (15 derniers votes dans l'ordre chronologique)
    const serie = humeurs
      .slice(0, 15)
      .reverse()
      .map((h, idx) => ({
        label: (h.created ?? '').slice(5, 10) || `#${idx + 1}`,
        score: h.score,
      }))

    return {
      moyenneRecente,
      delta,
      tauxSatisfaction,
      repartition,
      topTag,
      serie,
      alerteBaisse: moyenneRecente !== null && moyenneRecente < 3,
    }
  }, [humeurs])

  const humeursFiltrees = useMemo(
    () => (filtreScore === 0 ? humeurs : humeurs.filter((h) => h.score === filtreScore)),
    [humeurs, filtreScore],
  )

  const envoyerVote = async (valeurScore: 1 | 2 | 3 | 4 | 5, tagCode: string, texte: string) => {
    const commentaireFinal = [tagCode ? `[${tagCode}]` : '', texte.trim()].filter(Boolean).join(' ')
    await creerHumeur(siteId, {
      auteurId: session.id ?? session.email,
      score: valeurScore,
      commentaire: commentaireFinal,
    })
    await onRafraichir()
  }

  const gererEnvoi = async (e: FormEvent) => {
    e.preventDefault()
    await envoyerVote(score, tagSelectionne, commentaire)
    toast.success('Merci ! Ton ressenti a été enregistré anonymement')
    setCommentaire('')
    setTagSelectionne('')
  }

  const gererVoteBorne = async (valeur: 1 | 2 | 3 | 4 | 5) => {
    await envoyerVote(valeur, '', '')
    setMerciBorne(true)
    setTimeout(() => setMerciBorne(false), 2000)
  }

  const creerSujetPoint15 = async (titre: string, detail: string) => {
    await creerNote(siteId, {
      auteurId: session.id ?? session.email,
      titre: `[URGENT] ${titre}`,
      contenu: detail,
      pourDateReunion: new Date().toISOString().slice(0, 10),
    })
    toast.success('Sujet ajouté aux Notes pré-réunion pour le prochain Point 15')
    await onRafraichir()
  }

  /* Mode Borne tactile plein écran (tablette / sortie Point 15) */
  if (modeBorne) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#223A66] p-6 text-white">
        <button
          type="button"
          onClick={() => setModeBorne(false)}
          className="absolute right-6 top-6 inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
        >
          <Minimize2 className="h-4 w-4" />
          Quitter le mode Borne
        </button>

        {merciBorne ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="h-20 w-20 text-emerald-400" />
            <h2 className="text-3xl font-bold">Merci pour ton ressenti !</h2>
            <p className="text-sm text-white/75">Vote anonyme enregistré · Prêt pour le suivant...</p>
          </div>
        ) : (
          <div className="w-full max-w-4xl space-y-8 text-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-white/60">
                Baromètre Terrain · Vote 100 % anonyme
              </p>
              <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
                Comment s&apos;est passée ta journée aujourd&apos;hui ?
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {SCORES.map((s) => (
                <button
                  key={s.valeur}
                  type="button"
                  onClick={() => void gererVoteBorne(s.valeur)}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-6 transition hover:scale-105 hover:bg-white hover:text-[#223A66]"
                >
                  <span className="text-5xl">{s.emoji}</span>
                  <span className="text-base font-bold">{s.libelle}</span>
                  <span className="text-[11px] opacity-75">{s.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Baromètre humeur</h1>
          <p className="text-xs text-[#5D6F8F]">
            Prise de pouls anonyme terrain, tendances et signaux faibles d&apos;équipe
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModeBorne(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#223A66] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a2d50]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Mode Borne Point 15
        </button>
      </div>

      {/* Vigilance managériale actionnable */}
      {stats.alerteBaisse && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B82F29]/30 bg-[#B82F29]/10 px-4 py-3 text-xs font-semibold text-[#B82F29]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Vigilance managériale : la moyenne récente ({stats.moyenneRecente}/5) est passée sous 3/5.
              Pensez à ouvrir un temps d&apos;échange au prochain Point 15.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              void creerSujetPoint15(
                'Point climat équipe (Baromètre < 3/5)',
                `Moyenne récente à ${stats.moyenneRecente}/5${stats.topTag ? ` — sujet le plus remonté : ${stats.topTag.label}` : ''}.`,
              )
            }
            className="rounded-lg bg-[#B82F29] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#8D001A]"
          >
            Créer un sujet Point 15
          </button>
        </div>
      )}

      {/* 4 KPIs intelligents */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Moyenne récente</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-[#223A66]">
              {stats.moyenneRecente ?? '—'}
              <span className="text-xs font-medium text-[#5D6F8F]"> / 5</span>
            </p>
            {stats.delta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  stats.delta > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : stats.delta < 0
                      ? 'bg-[#B82F29]/12 text-[#B82F29]'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {stats.delta > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : stats.delta < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : null}
                {stats.delta > 0 ? `+${stats.delta}` : stats.delta}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Satisfaction (≥ 4/5)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{stats.tauxSatisfaction}%</p>
        </div>

        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Participation</p>
          <p className="mt-1 text-2xl font-bold text-[#223A66]">
            {humeurs.length} <span className="text-xs font-medium text-[#5D6F8F]">votes</span>
          </p>
        </div>

        <div className="rounded-xl border border-[#D3D8E0] bg-white p-3.5 shadow-xs">
          <p className="text-xs font-semibold text-[#5D6F8F]">Sujet n°1 remonté</p>
          <p className="mt-1 truncate text-sm font-bold text-[#223A66]">
            {stats.topTag ? `${stats.topTag.label} (${stats.topTag.nb}×)` : 'Aucun tag récent'}
          </p>
        </div>
      </div>

      {/* Formulaire de saisie expressive */}
      <form
        onSubmit={gererEnvoi}
        className="space-y-4 rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#223A66]">Partager mon ressenti (anonyme)</h2>
          <span className="text-[11px] text-[#5D6F8F]">1 clic + contexte optionnel</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {SCORES.map((s) => {
            const actif = score === s.valeur
            return (
              <button
                key={s.valeur}
                type="button"
                onClick={() => setScore(s.valeur)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-3 transition ${
                  actif
                    ? s.actifClasse
                    : 'border-[#D3D8E0] bg-[#F2F4F7]/60 hover:border-[#223A66]/40 hover:bg-white'
                }`}
              >
                <span className="text-2xl">{s.emoji}</span>
                <span className={`text-xs font-bold ${actif ? s.couleur : 'text-[#223A66]'}`}>
                  {s.libelle}
                </span>
                <span className="text-[10px] text-[#5D6F8F]">{s.description}</span>
              </button>
            )
          })}
        </div>

        {/* Tags de contexte terrain */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5D6F8F]">
            <Sparkles className="h-3.5 w-3.5" />
            Facteur clé :
          </span>
          {TAGS_CONTEXTE.map((t) => (
            <button
              key={t.code}
              type="button"
              onClick={() => setTagSelectionne(tagSelectionne === t.code ? '' : t.code)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                tagSelectionne === t.code
                  ? 'bg-[#223A66] text-white'
                  : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            placeholder="Un mot sur la journée (point positif, irritant, besoin...) — optionnel"
            className="flex-1 rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#B82F29] px-5 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
          >
            <Send className="h-4 w-4" />
            Envoyer
          </button>
        </div>
      </form>

      {/* Graphique d'évolution + Répartition */}
      {humeurs.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs lg:col-span-2">
            <h2 className="mb-3 text-sm font-bold text-[#223A66]">Évolution récente</h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.serie} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="humeurGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#223A66" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#223A66" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5D6F8F' }} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: '#5D6F8F' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#223A66"
                    strokeWidth={2.5}
                    fill="url(#humeurGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-[#223A66]">Répartition</h2>
            <div className="space-y-2.5">
              {stats.repartition.map((r) => (
                <button
                  key={r.valeur}
                  type="button"
                  onClick={() => setFiltreScore(filtreScore === r.valeur ? 0 : r.valeur)}
                  className={`flex w-full items-center gap-2 rounded-lg p-1 text-left text-xs transition ${
                    filtreScore === r.valeur ? 'bg-[#F2F4F7] ring-1 ring-[#223A66]/30' : 'hover:bg-[#F2F4F7]/60'
                  }`}
                >
                  <span className="w-5 text-center text-base">{r.emoji}</span>
                  <span className="w-14 font-semibold text-[#223A66]">{r.libelle}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F2F4F7]">
                    <div className={`h-full rounded-full ${r.barre}`} style={{ width: `${r.pct}%` }} />
                  </div>
                  <span className="w-10 text-right font-bold text-[#5D6F8F]">{r.pct}%</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Flux des retours */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#223A66]">
            Derniers retours ({humeursFiltrees.length})
          </h2>
          {filtreScore !== 0 && (
            <button
              type="button"
              onClick={() => setFiltreScore(0)}
              className="text-xs font-semibold text-[#B82F29] hover:underline"
            >
              Afficher tous les niveaux
            </button>
          )}
        </div>

        {humeursFiltrees.length === 0 ? (
          <div className="rounded-xl border border-[#D3D8E0] bg-white p-6 text-center text-sm text-[#5D6F8F]">
            Aucun retour dans ce filtre.
          </div>
        ) : (
          humeursFiltrees.map((h) => {
            const cfg = SCORES.find((s) => s.valeur === h.score) ?? SCORES[2]
            const { tag, texte } = extraireTagHumeur(h.commentaire)
            return (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white px-4 py-3 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{cfg.emoji}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm font-bold ${cfg.couleur}`}>
                        {cfg.libelle} ({h.score}/5)
                      </p>
                      {tag && (
                        <span className="rounded-full bg-[#223A66]/10 px-2 py-0.5 text-[10px] font-bold text-[#223A66]">
                          {tag}
                        </span>
                      )}
                    </div>
                    {texte && <p className="mt-0.5 text-xs text-[#5D6F8F]">{texte}</p>}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {texte && (
                    <button
                      type="button"
                      onClick={() =>
                        void creerSujetPoint15(
                          `Retour humeur (${tag ?? cfg.libelle})`,
                          texte,
                        )
                      }
                      title="Ajouter aux Notes pré-réunion"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F2F4F7] px-2 py-1 text-[11px] font-semibold text-[#223A66] hover:bg-[#223A66] hover:text-white"
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5" />
                      Note Point 15
                    </button>
                  )}
                  <span className="text-[11px] text-[#5D6F8F]">{(h.created ?? '').slice(0, 10)}</span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
