import { useState, type FormEvent } from 'react'
import { Archive, ArrowRightCircle, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { archiverNote, creerAction, creerNote } from '../services/serviceReunions'
import type { NotePreReunion, UtilisateurSession } from '../types/reunions'

interface VueNotesProps {
  session: UtilisateurSession
  siteId: string
  notes: NotePreReunion[]
  onRafraichir: () => Promise<void>
}

export function VueNotes({ session, siteId, notes, onRafraichir }: VueNotesProps) {
  const [titre, setTitre] = useState('')
  const [contenu, setContenu] = useState('')
  const [pourDate, setPourDate] = useState('')
  const [voirArchives, setVoirArchives] = useState(false)

  const visibles = notes.filter((n) => n.archivee === voirArchives)

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!titre.trim()) return
    await creerNote(siteId, {
      auteurId: session.id ?? session.email,
      titre: titre.trim(),
      contenu: contenu.trim(),
      pourDateReunion: pourDate || null,
    })
    toast.success('Sujet ajouté pour le prochain Point 15')
    setTitre('')
    setContenu('')
    setPourDate('')
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Notes pré-réunion</h1>
          <p className="text-xs text-[#5D6F8F]">
            Préparez les sujets à aborder lors du prochain Point 15 / Com 30
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVoirArchives((v) => !v)}
          className="rounded-lg border border-[#D3D8E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#F2F4F7]"
        >
          {voirArchives ? 'Voir sujets actifs' : 'Voir archives'}
        </button>
      </div>

      {!voirArchives && (
        <form
          onSubmit={gererAjout}
          className="space-y-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Sujet à aborder..."
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] sm:col-span-3"
            />
            <input
              type="date"
              value={pourDate}
              onChange={(e) => setPourDate(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66]"
            />
          </div>
          <textarea
            rows={2}
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder="Détails, contexte ou chiffre clé..."
            className="w-full rounded-lg border border-[#D3D8E0] p-2.5 text-sm text-[#223A66]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
            >
              <Plus className="h-4 w-4" />
              Ajouter la note
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {visibles.length === 0 ? (
          <div className="col-span-full rounded-xl border border-[#D3D8E0] bg-white p-8 text-center text-sm text-[#5D6F8F]">
            Aucune note {voirArchives ? 'archivée' : 'active'}.
          </div>
        ) : (
          visibles.map((n) => (
            <div
              key={n.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#223A66]">{n.titre}</h3>
                  <div className="flex items-center gap-1">
                    {!n.archivee && (
                      <button
                        type="button"
                        onClick={async () => {
                          await creerAction(siteId, {
                            reunionId: null,
                            description: n.contenu ? `${n.titre} — ${n.contenu}` : n.titre,
                            responsableId: null,
                            echeance: n.pourDateReunion,
                            statut: 'pending',
                            priorite: 'normale',
                          })
                          await archiverNote(siteId, n.id, true)
                          toast.success('Note basculée dans le Plan d’actions')
                          await onRafraichir()
                        }}
                        title="Transformer en action"
                        className="rounded p-1 text-[#223A66] hover:bg-[#223A66]/10"
                      >
                        <ArrowRightCircle className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await archiverNote(siteId, n.id, !n.archivee)
                        await onRafraichir()
                      }}
                      title={n.archivee ? 'Désarchiver' : 'Archiver'}
                      className="rounded p-1 text-[#5D6F8F] hover:bg-[#F2F4F7] hover:text-[#223A66]"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {n.contenu && <p className="mt-1 text-xs text-[#5D6F8F]">{n.contenu}</p>}
              </div>
              {n.pourDateReunion && (
                <p className="text-[11px] font-semibold text-[#223A66]">
                  Pour le point du : {n.pourDateReunion}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
