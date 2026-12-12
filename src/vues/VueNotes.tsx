import { useMemo, useState, type FormEvent } from 'react'
import {
  Archive,
  ArrowRightCircle,
  Calendar,
  Check,
  ClipboardCopy,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ModalConfirmation } from '../composants/communs/ModalConfirmation'
import {
  archiverNote,
  creerAction,
  creerNote,
  modifierNote,
  supprimerNote,
} from '../services/serviceReunions'
import type {
  ActionPilotage,
  Collaborateur,
  NotePreReunion,
  UtilisateurSession,
} from '../types/reunions'

type PrioriteAction = ActionPilotage['priorite']

interface VueNotesProps {
  session: UtilisateurSession
  siteId: string
  notes: NotePreReunion[]
  collaborateurs: Collaborateur[]
  onRafraichir: () => Promise<void>
}

interface TagNote {
  code: string
  label: string
  classe: string
  bordure: string
}

const TAGS_NOTES: TagNote[] = [
  { code: 'SSE', label: 'Sécurité / SSE', classe: 'bg-[#B82F29]/12 text-[#B82F29]', bordure: 'border-l-[#B82F29]' },
  { code: 'BLOCAGE', label: 'Blocage', classe: 'bg-amber-100 text-amber-800', bordure: 'border-l-amber-500' },
  { code: 'IDEE', label: 'Amélioration', classe: 'bg-emerald-100 text-emerald-800', bordure: 'border-l-emerald-600' },
  { code: 'INFO', label: 'Info équipe', classe: 'bg-sky-100 text-sky-800', bordure: 'border-l-sky-600' },
  { code: 'URGENT', label: 'Urgent', classe: 'bg-rose-100 text-rose-800', bordure: 'border-l-rose-600' },
]

function extraireTag(titreBrut: string): { tag: TagNote | null; titrePropre: string } {
  const match = titreBrut.match(/^\[([A-Z]+)\]\s*(.*)$/)
  if (!match) return { tag: null, titrePropre: titreBrut }
  const found = TAGS_NOTES.find((t) => t.code === match[1])
  if (!found) return { tag: null, titrePropre: titreBrut }
  return { tag: found, titrePropre: match[2] || titreBrut }
}

function ajouterJoursIso(jours: number): string {
  const d = new Date()
  d.setDate(d.getDate() + jours)
  return d.toISOString().slice(0, 10)
}

function prochainLundiIso(): string {
  const d = new Date()
  const diff = (8 - d.getDay()) % 7 || 7
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

export function VueNotes({
  session,
  siteId,
  notes,
  collaborateurs,
  onRafraichir,
}: VueNotesProps) {
  const [titre, setTitre] = useState('')
  const [contenu, setContenu] = useState('')
  const [pourDate, setPourDate] = useState('')
  const [tagSelectionne, setTagSelectionne] = useState<string>('')
  const [voirArchives, setVoirArchives] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [filtreTag, setFiltreTag] = useState<string>('')

  // État pour la bascule intelligente Note -> Action
  const [noteConversionId, setNoteConversionId] = useState<string | null>(null)
  const [convRespId, setConvRespId] = useState('')
  const [convPriorite, setConvPriorite] = useState<PrioriteAction>('normale')

  // État pour l'édition inline d'une note
  const [editionNoteId, setEditionNoteId] = useState<string | null>(null)
  const [noteASupprimer, setNoteASupprimer] = useState<NotePreReunion | null>(null)
  const [editTitre, setEditTitre] = useState('')
  const [editContenu, setEditContenu] = useState('')
  const [editDate, setEditDate] = useState('')

  const ouvrirEditionNote = (n: NotePreReunion) => {
    setEditionNoteId(n.id)
    setEditTitre(n.titre)
    setEditContenu(n.contenu ?? '')
    setEditDate(n.pourDateReunion ? n.pourDateReunion.slice(0, 10) : '')
  }

  const sauvegarderEditionNote = async (id: string) => {
    if (!editTitre.trim()) return
    await modifierNote(siteId, id, {
      titre: editTitre.trim(),
      contenu: editContenu.trim(),
      pourDateReunion: editDate || null,
    })
    toast.success('Note mise à jour')
    setEditionNoteId(null)
    await onRafraichir()
  }

  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])
  const nbActives = useMemo(() => notes.filter((n) => !n.archivee).length, [notes])
  const nbArchivees = notes.length - nbActives

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return notes
      .filter((n) => n.archivee === voirArchives)
      .filter((n) => {
        const { tag, titrePropre } = extraireTag(n.titre)
        if (filtreTag && tag?.code !== filtreTag) return false
        if (q) {
          return (
            titrePropre.toLowerCase().includes(q) ||
            (n.contenu ?? '').toLowerCase().includes(q)
          )
        }
        return true
      })
      .sort((a, b) => (a.pourDateReunion || '9999-12-31').localeCompare(b.pourDateReunion || '9999-12-31'))
  }, [notes, voirArchives, filtreTag, recherche])

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!titre.trim()) return
    const titreFinal = tagSelectionne ? `[${tagSelectionne}] ${titre.trim()}` : titre.trim()
    await creerNote(siteId, {
      auteurId: session.id ?? session.email,
      titre: titreFinal,
      contenu: contenu.trim(),
      pourDateReunion: pourDate || null,
    })
    toast.success('Sujet ajouté pour le prochain Point 15')
    setTitre('')
    setContenu('')
    setPourDate('')
    setTagSelectionne('')
    await onRafraichir()
  }

  const copierOrdreDuJour = async () => {
    const sujets = notes.filter((n) => !n.archivee)
    if (sujets.length === 0) {
      toast.info('Aucun sujet actif à copier.')
      return
    }
    const lignes = [
      `📋 Ordre du jour — Prochain Point 15 (${sujets.length} sujet(s)) :`,
      ...sujets.map((n, i) => {
        const { tag, titrePropre } = extraireTag(n.titre)
        const prefixe = tag ? `[${tag.label}] ` : ''
        const detail = n.contenu ? ` — ${n.contenu}` : ''
        return `${i + 1}. ${prefixe}${titrePropre}${detail}`
      }),
    ].join('\n')
    await navigator.clipboard.writeText(lignes)
    toast.success(`Ordre du jour copié (${sujets.length} sujet(s)) — prêt pour Teams / mail`)
  }

  const confirmerConversionAction = async (n: NotePreReunion) => {
    const { titrePropre } = extraireTag(n.titre)
    await creerAction(siteId, {
      reunionId: null,
      description: n.contenu ? `${titrePropre} — ${n.contenu}` : titrePropre,
      responsableId: convRespId || null,
      echeance: n.pourDateReunion,
      statut: 'pending',
      priorite: convPriorite,
    })
    await archiverNote(siteId, n.id, true)
    toast.success('Note transformée en action et archivée')
    setNoteConversionId(null)
    setConvRespId('')
    setConvPriorite('normale')
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Notes pré-réunion</h1>
          <p className="text-xs text-[#5D6F8F]">
            <strong>{nbActives}</strong> sujet(s) prêt(s) pour le prochain Point 15 / Com 30
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!voirArchives && nbActives > 0 && (
            <button
              type="button"
              onClick={copierOrdreDuJour}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#223A66] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2d50]"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Copier l&apos;ordre du jour
            </button>
          )}
          <div className="inline-flex rounded-lg border border-[#D3D8E0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setVoirArchives(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                !voirArchives ? 'bg-[#223A66] text-white' : 'text-[#223A66] hover:bg-[#F2F4F7]'
              }`}
            >
              Actifs ({nbActives})
            </button>
            <button
              type="button"
              onClick={() => setVoirArchives(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                voirArchives ? 'bg-[#223A66] text-white' : 'text-[#223A66] hover:bg-[#F2F4F7]'
              }`}
            >
              Archives ({nbArchivees})
            </button>
          </div>
        </div>
      </div>

      {/* Formulaire de saisie rapide avec thématiques GT et raccourcis de date */}
      {!voirArchives && (
        <form
          onSubmit={gererAjout}
          className="space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
        >
          {/* Thématiques en 1 clic */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5D6F8F]">
              <Sparkles className="h-3.5 w-3.5" />
              Thématique :
            </span>
            {TAGS_NOTES.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => setTagSelectionne(tagSelectionne === t.code ? '' : t.code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  tagSelectionne === t.code
                    ? 'bg-[#223A66] text-white ring-2 ring-[#223A66]/25'
                    : `${t.classe} opacity-80 hover:opacity-100`
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Sujet à aborder au prochain Point 15..."
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] sm:col-span-3"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </div>

          <textarea
            rows={2}
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder="Détails, contexte ou chiffre clé (optionnel)..."
            className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
          />

          {/* Raccourcis de date */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#5D6F8F]">Pour le point du :</span>
            {[
              { label: "Aujourd'hui", val: ajouterJoursIso(0) },
              { label: 'Demain', val: ajouterJoursIso(1) },
              { label: 'Lundi prochain', val: prochainLundiIso() },
            ].map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setPourDate(r.val)}
                className={`rounded-md px-2 py-1 font-semibold transition ${
                  pourDate === r.val
                    ? 'bg-[#223A66] text-white'
                    : 'bg-[#F2F4F7] text-[#223A66] hover:bg-[#D3D8E0]/60'
                }`}
              >
                {r.label}
              </button>
            ))}
            <input
              type="date"
              value={pourDate}
              onChange={(e) => setPourDate(e.target.value)}
              className="rounded-md border border-[#D3D8E0] px-2 py-1 text-xs text-[#223A66]"
            />
            {pourDate && (
              <button
                type="button"
                onClick={() => setPourDate('')}
                className="text-[#5D6F8F] underline hover:text-[#B82F29]"
              >
                Effacer
              </button>
            )}
          </div>
        </form>
      )}

      {/* Recherche + Filtres par thématique */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5D6F8F]" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher une note..."
            className="w-full rounded-lg border border-[#D3D8E0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#223A66]"
          />
        </div>
        <select
          value={filtreTag}
          onChange={(e) => setFiltreTag(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
        >
          <option value="">Toutes thématiques</option>
          {TAGS_NOTES.map((t) => (
            <option key={t.code} value={t.code}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Grille des notes */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {visibles.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
            Aucune note {voirArchives ? 'archivée' : 'active'} dans ce filtre.
          </div>
        ) : (
          visibles.map((n) => {
            const { tag, titrePropre } = extraireTag(n.titre)
            const enConversion = noteConversionId === n.id
            const enEdition = editionNoteId === n.id

            if (enEdition) {
              return (
                <div
                  key={n.id}
                  className="space-y-2.5 rounded-xl border-2 border-[#223A66] bg-white p-4 shadow-sm"
                >
                  <p className="text-xs font-bold text-[#223A66]">Modifier la note</p>
                  <input
                    value={editTitre}
                    onChange={(e) => setEditTitre(e.target.value)}
                    placeholder="Titre de la note"
                    className="w-full rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
                  />
                  <textarea
                    rows={3}
                    value={editContenu}
                    onChange={(e) => setEditContenu(e.target.value)}
                    placeholder="Détails..."
                    className="w-full rounded-lg border border-[#D3D8E0] p-2 text-xs text-[#223A66]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="rounded-md border border-[#D3D8E0] px-2 py-1 text-xs text-[#223A66]"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditionNoteId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D3D8E0] px-2.5 py-1 text-xs font-semibold text-[#5D6F8F]"
                      >
                        <X className="h-3.5 w-3.5" /> Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => void sauvegarderEditionNote(n.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Enregistrer
                      </button>
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <div
                key={n.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border border-[#D3D8E0] border-l-4 ${
                  tag ? tag.bordure : 'border-l-[#223A66]'
                } bg-white p-4 shadow-xs transition hover:shadow-sm`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      {tag && (
                        <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${tag.classe}`}>
                          {tag.label}
                        </span>
                      )}
                      <h3 className="text-sm font-bold text-[#223A66]">{titrePropre}</h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!n.archivee && (
                        <button
                          type="button"
                          onClick={() => {
                            if (enConversion) {
                              setNoteConversionId(null)
                            } else {
                              setNoteConversionId(n.id)
                              setConvPriorite(tag?.code === 'URGENT' || tag?.code === 'SSE' ? 'haute' : 'normale')
                            }
                          }}
                          title="Transformer en action"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#223A66]/10 px-2 py-1 text-[11px] font-semibold text-[#223A66] hover:bg-[#223A66] hover:text-white"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          Action
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => ouvrirEditionNote(n)}
                        title="Modifier la note"
                        className="rounded-lg p-1.5 text-[#5D6F8F] hover:bg-[#F2F4F7] hover:text-[#223A66]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await archiverNote(siteId, n.id, !n.archivee)
                          toast.success(n.archivee ? 'Note restaurée' : 'Note archivée')
                          await onRafraichir()
                        }}
                        title={n.archivee ? 'Désarchiver' : 'Archiver'}
                        className="rounded-lg p-1.5 text-[#5D6F8F] hover:bg-[#F2F4F7] hover:text-[#223A66]"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteASupprimer(n)}
                        title="Supprimer la note"
                        className="rounded-lg p-1.5 text-[#5D6F8F] hover:bg-[#B82F29]/10 hover:text-[#B82F29]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {n.contenu && <p className="text-xs leading-relaxed text-[#5D6F8F]">{n.contenu}</p>}
                </div>

                {/* Panneau inline de conversion intelligente en Action */}
                {enConversion && (
                  <div className="space-y-2 rounded-lg border border-[#223A66]/20 bg-[#F2F4F7] p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#223A66]">
                      <span>Basculer vers le Plan d&apos;actions</span>
                      <button
                        type="button"
                        onClick={() => setNoteConversionId(null)}
                        className="text-[#5D6F8F] hover:text-[#223A66]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <select
                        value={convRespId}
                        onChange={(e) => setConvRespId(e.target.value)}
                        className="rounded-md border border-[#D3D8E0] bg-white px-2 py-1.5 text-xs text-[#223A66]"
                      >
                        <option value="">Responsable (optionnel)...</option>
                        {actifs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nom}
                          </option>
                        ))}
                      </select>
                      <select
                        value={convPriorite}
                        onChange={(e) => setConvPriorite(e.target.value as PrioriteAction)}
                        className="rounded-md border border-[#D3D8E0] bg-white px-2 py-1.5 text-xs font-semibold text-[#223A66]"
                      >
                        <option value="haute">🔴 Priorité Haute</option>
                        <option value="normale">🔵 Priorité Normale</option>
                        <option value="basse">⚪ Priorité Basse</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => confirmerConversionAction(n)}
                      className="w-full rounded-md bg-[#B82F29] py-1.5 text-xs font-semibold text-white hover:bg-[#8D001A]"
                    >
                      Créer l&apos;action et archiver la note
                    </button>
                  </div>
                )}

                {n.pourDateReunion && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#223A66]">
                    <Calendar className="h-3 w-3" />
                    Pour le point du : {n.pourDateReunion}
                  </p>
                )}
              </div>
            )
          })
        )}
      </div>

      <ModalConfirmation
        ouvert={Boolean(noteASupprimer)}
        titre="Supprimer la note"
        message={
          noteASupprimer
            ? `Voulez-vous supprimer définitivement la note « ${extraireTag(noteASupprimer.titre).titrePropre} » ?`
            : ''
        }
        libelleConfirmer="Supprimer"
        onAnnuler={() => setNoteASupprimer(null)}
        onConfirmer={async () => {
          if (!noteASupprimer) return
          await supprimerNote(siteId, noteASupprimer.id)
          setNoteASupprimer(null)
          toast.info('Note supprimée')
          await onRafraichir()
        }}
      />
    </div>
  )
}
