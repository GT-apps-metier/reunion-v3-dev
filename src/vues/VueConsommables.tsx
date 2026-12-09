import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Package,
  Plus,
  Search,
  ShoppingCart,
} from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerConsommable, majStatutConsommable } from '../services/serviceReunions'
import type { Collaborateur, DemandeConsommable, StatutConsommable } from '../types/reunions'

interface VueConsommablesProps {
  siteId: string
  consommables: DemandeConsommable[]
  collaborateurs: Collaborateur[]
  peutTraiter: boolean
  onRafraichir: () => Promise<void>
}

const ARTICLES_RAPIDES = [
  'Film étirable palettes',
  'Gants de manutention (EPI)',
  'Étiquettes thermiques',
  'Ruban adhésif colis',
  'Gilets haute visibilité',
  'Marqueurs / Fournitures quai',
]

export function VueConsommables({
  siteId,
  consommables,
  collaborateurs,
  peutTraiter,
  onRafraichir,
}: VueConsommablesProps) {
  const [filtre, setFiltre] = useState<'tous' | StatutConsommable>('tous')
  const [recherche, setRecherche] = useState('')
  const [article, setArticle] = useState('')
  const [demandeurId, setDemandeurId] = useState('')
  const [quantite, setQuantite] = useState(1)
  const [details, setDetails] = useState('')

  const actifs = useMemo(() => collaborateurs.filter((c) => c.actif), [collaborateurs])

  const enAttente = consommables.filter((c) => c.statut === 'pending')
  const commandes = consommables.filter((c) => c.statut === 'ordered')
  const livres = consommables.filter((c) => c.statut === 'delivered')

  /** Détection automatique de doublon sur les besoins en cours */
  const doublonDetecte = useMemo(() => {
    const q = article.trim().toLowerCase()
    if (q.length < 3) return null
    return (
      consommables.find(
        (c) => c.statut !== 'delivered' && c.article.toLowerCase().includes(q),
      ) ?? null
    )
  }, [article, consommables])

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return consommables.filter((c) => {
      if (filtre !== 'tous' && c.statut !== filtre) return false
      if (q && !c.article.toLowerCase().includes(q) && !c.details.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [consommables, filtre, recherche])

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!article.trim()) return
    await creerConsommable(siteId, {
      demandeurId: demandeurId || null,
      article: article.trim(),
      details: details.trim(),
      quantite,
    })
    toast.success('Besoin terrain enregistré')
    setArticle('')
    setDemandeurId('')
    setDetails('')
    setQuantite(1)
    await onRafraichir()
  }

  const copierListeCommande = async () => {
    if (enAttente.length === 0) {
      toast.info('Aucun article en attente de commande.')
      return
    }
    const texte = [
      'Bonjour, voici la liste des besoins terrain à commander :',
      ...enAttente.map((c) => `- ${c.article} (Qté : ${c.quantite})${c.details ? ` — ${c.details}` : ''}`),
    ].join('\n')
    await navigator.clipboard.writeText(texte)
    toast.success(`${enAttente.length} article(s) copiés — prêt à coller dans un mail ou ERP`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Besoins terrain &amp; Consommables</h1>
          <p className="text-xs text-[#5D6F8F]">
            Remontées Point 15, détection de doublons et export rapide vers commande fournisseur
          </p>
        </div>

        <button
          type="button"
          onClick={copierListeCommande}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#223A66] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a2d50]"
        >
          <ClipboardCopy className="h-4 w-4" />
          Copier la liste à commander ({enAttente.length})
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFiltre('pending')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs hover:border-[#B82F29]"
        >
          <p className="text-[11px] font-bold uppercase text-[#5D6F8F]">À commander</p>
          <p className="mt-1 text-2xl font-bold text-[#B82F29]">{enAttente.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setFiltre('ordered')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs hover:border-amber-500"
        >
          <p className="text-[11px] font-bold uppercase text-[#5D6F8F]">Commandés</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{commandes.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setFiltre('delivered')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs hover:border-emerald-600"
        >
          <p className="text-[11px] font-bold uppercase text-[#5D6F8F]">Livrés</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{livres.length}</p>
        </button>
      </div>

      {/* Formulaire avec raccourcis rapides & anti-doublon */}
      <form
        onSubmit={gererAjout}
        className="space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
      >
        <div className="flex flex-wrap gap-1.5">
          {ARTICLES_RAPIDES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setArticle(item)}
              className="rounded-full border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1 text-[11px] font-semibold text-[#223A66] hover:border-[#223A66]"
            >
              + {item}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
          <input
            required
            value={article}
            onChange={(e) => setArticle(e.target.value)}
            placeholder="Article (ex. Film étirable, Gants EPI, Étiquettes...)"
            className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-4"
          />
          <select
            value={demandeurId}
            onChange={(e) => setDemandeurId(e.target.value)}
            className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-3"
          >
            <option value="">Demandé par / Pour...</option>
            {actifs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={quantite}
            onChange={(e) => setQuantite(Math.max(1, Number(e.target.value)))}
            className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-1"
          />
          <input
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Précisions..."
            className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Demander
          </button>
        </div>

        {doublonDetecte && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Doublon potentiel :</strong> « {doublonDetecte.article} » (×
              {doublonDetecte.quantite}) est déjà{' '}
              {doublonDetecte.statut === 'ordered' ? 'commandé' : 'en attente'}.
            </span>
          </div>
        )}
      </form>

      {/* Filtres & Recherche */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'tous', label: `Tous (${consommables.length})` },
              { id: 'pending', label: 'À commander' },
              { id: 'ordered', label: 'Commandés' },
              { id: 'delivered', label: 'Livrés' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltre(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filtre === f.id
                  ? 'bg-[#223A66] text-white'
                  : 'border border-[#D3D8E0] bg-white text-[#223A66]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5D6F8F]" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Filtrer un article..."
            className="rounded-lg border border-[#D3D8E0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#223A66]"
          />
        </div>
      </div>

      {/* Liste */}
      <div className="space-y-2">
        {visibles.map((c) => {
          const demandeur = collaborateurs.find((x) => x.id === c.demandeurId)
          return (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-[#223A66]/10 p-2 text-[#223A66]">
                  <Package className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#223A66]">
                      {c.article} <span className="text-[#B82F29]">×{c.quantite}</span>
                    </p>
                    <BadgeAlerte
                      niveau={
                        c.statut === 'delivered'
                          ? 'conforme'
                          : c.statut === 'ordered'
                            ? 'attention'
                            : 'critique'
                      }
                      libelle={
                        c.statut === 'delivered'
                          ? 'Livré'
                          : c.statut === 'ordered'
                            ? 'Commandé'
                            : 'À commander'
                      }
                      compact
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-[#5D6F8F]">
                    Demandé par : <strong className="text-[#223A66]">{demandeur?.nom ?? 'Équipe'}</strong>
                    {c.details ? ` · ${c.details}` : ''}
                  </p>
                </div>
              </div>

            {peutTraiter && (
              <div className="flex items-center gap-2">
                {c.statut === 'pending' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await majStatutConsommable(siteId, c.id, 'ordered')
                      toast.success('Marqué comme commandé')
                      await onRafraichir()
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" />
                    Commandé
                  </button>
                )}
                {c.statut !== 'delivered' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await majStatutConsommable(siteId, c.id, 'delivered')
                      toast.success('Marqué comme livré')
                      await onRafraichir()
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Livré
                  </button>
                )}
              </div>
            )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
