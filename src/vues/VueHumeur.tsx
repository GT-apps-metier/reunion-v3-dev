import { useState, type FormEvent } from 'react'
import { Smile } from 'lucide-react'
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
          Prenez le pouls de l&apos;équipe avant ou après chaque Point 15
        </p>
      </div>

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
