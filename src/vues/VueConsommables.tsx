import { useState, type FormEvent } from 'react'
import { Package, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { creerConsommable, majStatutConsommable } from '../services/serviceReunions'
import type { Collaborateur, DemandeConsommable, StatutConsommable } from '../types/reunions'

interface VueConsommablesProps {
  siteId: string
  consommables: DemandeConsommable[]
  collaborateurs: Collaborateur[]
  peutTraiter: boolean
  onRafraichir: () => Promise<void>
}

export function VueConsommables({
  siteId,
  consommables,
  collaborateurs,
  peutTraiter,
  onRafraichir,
}: VueConsommablesProps) {
  const [article, setArticle] = useState('')
  const [quantite, setQuantite] = useState(1)
  const [details, setDetails] = useState('')

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!article.trim()) return
    await creerConsommable(siteId, {
      demandeurId: collaborateurs[0]?.id ?? null,
      article: article.trim(),
      details: details.trim(),
      quantite,
    })
    toast.success('Besoin terrain enregistré')
    setArticle('')
    setDetails('')
    setQuantite(1)
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">Besoins terrain &amp; Consommables</h1>
        <p className="text-xs text-[#5D6F8F]">
          Remontées de besoins matériels/consommables exprimés en Point 15
        </p>
      </div>

      <form
        onSubmit={gererAjout}
        className="grid grid-cols-1 gap-2 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs md:grid-cols-12"
      >
        <input
          required
          value={article}
          onChange={(e) => setArticle(e.target.value)}
          placeholder="Article (ex. Film étirable, Gants EPI, Étiquettes...)"
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-5"
        />
        <input
          type="number"
          min={1}
          value={quantite}
          onChange={(e) => setQuantite(Math.max(1, Number(e.target.value)))}
          className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <input
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Précisions..."
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-3"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
        >
          <Plus className="h-4 w-4" />
          Demander
        </button>
      </form>

      <div className="space-y-2">
        {consommables.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <Package className="h-5 w-5 text-[#223A66]" />
              <div>
                <p className="text-sm font-bold text-[#223A66]">
                  {c.article} <span className="text-[#B82F29]">×{c.quantite}</span>
                </p>
                {c.details && <p className="text-xs text-[#5D6F8F]">{c.details}</p>}
              </div>
            </div>
            {peutTraiter && (
              <select
                value={c.statut}
                onChange={async (e) => {
                  await majStatutConsommable(siteId, c.id, e.target.value as StatutConsommable)
                  toast.success('Statut mis à jour')
                  await onRafraichir()
                }}
                className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
              >
                <option value="pending">En attente</option>
                <option value="ordered">Commandé</option>
                <option value="delivered">Livré</option>
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
