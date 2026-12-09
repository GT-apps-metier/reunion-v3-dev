import { useState, type FormEvent } from 'react'
import { AlertTriangle, Smile } from 'lucide-react'
import { toast } from 'sonner'
import { creerHumeur } from '../services/serviceReunions'
import type { HumeurEquipe, UtilisateurSession } from '../types/reunions'

interface VueHumeurProps {
  session: UtilisateurSession
  siteId: string
  humeurs: HumeurEquipe[]
  onRafraichir: () => Promise<void>
}

const SCORES: { valeur: 1 | 2 | 3 | 4 | 5; libelle: string }[] = [
  { valeur: 1, libelle: '1 · Tendu' },
  { valeur: 2, libelle: '2 · Moyen' },
  { valeur: 3, libelle: '3 · Neutre' },
  { valeur: 4, libelle: '4 · Bon' },
  { valeur: 5, libelle: '5 · Excellent' },
]

export function VueHumeur({ session, siteId, humeurs, onRafraichir }: VueHumeurProps) {
  const [score, setScore] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [commentaire, setCommentaire] = useState('')

  const recents = humeurs.slice(0, 10)
  const moyenne =
    recents.length > 0
      ? Number((recents.reduce((acc, h) => acc + h.score, 0) / recents.length).toFixed(1))
      : null
  const alerteBaisse = moyenne !== null && moyenne < 3

  const gererEnvoi = async (e: FormEvent) => {
    e.preventDefault()
    await creerHumeur(siteId, {
      auteurId: session.id ?? session.email,
      score,
      commentaire: commentaire.trim(),
    })
    toast.success('Humeur enregistrée')
    setCommentaire('')
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">Baromètre humeur</h1>
        <p className="text-xs text-[#5D6F8F]">
          Saisie anonyme terrain — moyenne récente : <strong>{moyenne ?? '—'} / 5</strong>
        </p>
      </div>

      {alerteBaisse && (
        <div className="flex items-center gap-2 rounded-xl border border-[#B82F29]/30 bg-[#B82F29]/10 px-4 py-3 text-xs font-semibold text-[#B82F29]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Vigilance managériale : la moyenne d&apos;humeur récente ({moyenne}/5) est passée sous
          3/5. Pensez à ouvrir un temps d&apos;échange au prochain Point 15.
        </div>
      )}

      <form
        onSubmit={gererEnvoi}
        className="space-y-4 rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap gap-2">
          {SCORES.map((s) => (
            <button
              key={s.valeur}
              type="button"
              onClick={() => setScore(s.valeur)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                score === s.valeur
                  ? 'bg-[#223A66] text-white'
                  : 'border border-[#D3D8E0] bg-[#F2F4F7] text-[#223A66] hover:border-[#223A66]'
              }`}
            >
              {s.libelle}
            </button>
          ))}
        </div>

        <input
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          placeholder="Commentaire optionnel (charge, ambiance, point positif...)"
          className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
        >
          <Smile className="h-4 w-4" />
          Partager mon ressenti
        </button>
      </form>

      <div className="space-y-2">
        {humeurs.map((h) => (
          <div
            key={h.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white px-4 py-3 shadow-xs"
          >
            <div>
              <p className="text-sm font-bold text-[#223A66]">Score : {h.score} / 5</p>
              {h.commentaire && <p className="text-xs text-[#5D6F8F]">{h.commentaire}</p>}
            </div>
            <span className="text-[11px] text-[#5D6F8F]">{(h.created ?? '').slice(0, 10)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
