import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  CornerDownLeft,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Search,
  Smile,
  StickyNote,
  Users,
  X,
} from 'lucide-react'
import type { DonneesSiteReunions } from '../../services/serviceReunions'
import type { OngletNavigation } from '../../types/reunions'

interface PaletteCommandesProps {
  ouvert: boolean
  onFermer: () => void
  ongletsAutorises: OngletNavigation[]
  donnees: DonneesSiteReunions
  onNaviguer: (onglet: OngletNavigation) => void
}

interface ResultatPalette {
  id: string
  categorie: 'Navigation' | 'Actions' | 'Notes' | 'Équipe'
  titre: string
  sousTitre?: string
  onglet: OngletNavigation
}

const VUES_PALETTE: { id: OngletNavigation; titre: string; motsCles: string }[] = [
  { id: 'tableau_de_bord', titre: 'Cockpit Point 15', motsCles: 'dashboard accueil tv' },
  { id: 'reunions', titre: 'Réunions & Comptes-Rendus', motsCles: 'point 15 com 30 cr' },
  { id: 'actions', titre: "Plan d'actions", motsCles: 'kanban taches retard' },
  { id: 'notes', titre: 'Notes pré-réunion', motsCles: 'ordre du jour sujets' },
  { id: 'humeur', titre: 'Baromètre humeur & Mode Borne', motsCles: 'climat ressenti vote' },
  { id: 'equipe', titre: 'Équipe & Organigramme', motsCles: 'collaborateurs annuaire' },
  { id: 'conges', titre: 'Congés, Absences & Planning', motsCles: 'rtt cp modulation fermetures' },
  { id: 'planning', titre: 'Rituels & Causeries SSE', motsCles: 'securite emargement' },
  { id: 'consommables', titre: 'Besoins terrain & Consommables', motsCles: 'commande materiel' },
  { id: 'admin_sites', titre: 'Admin Multi-Sites & Audit', motsCles: 'rbac securite' },
]

function iconeOnglet(onglet: OngletNavigation) {
  switch (onglet) {
    case 'tableau_de_bord':
      return LayoutDashboard
    case 'reunions':
      return MessageSquareText
    case 'actions':
      return CheckSquare
    case 'notes':
      return StickyNote
    case 'humeur':
      return Smile
    case 'equipe':
      return Users
    case 'conges':
      return CalendarDays
    case 'planning':
      return CalendarClock
    case 'consommables':
      return Package
    case 'admin_sites':
      return Building2
  }
}

export function PaletteCommandes({
  ouvert,
  onFermer,
  ongletsAutorises,
  donnees,
  onNaviguer,
}: PaletteCommandesProps) {
  const [requete, setRequete] = useState('')
  const [indexActif, setIndexActif] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ouvert) {
      setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [ouvert])

  const resultats = useMemo<ResultatPalette[]>(() => {
    const q = requete.trim().toLowerCase()
    const items: ResultatPalette[] = []

    for (const v of VUES_PALETTE) {
      if (!ongletsAutorises.includes(v.id)) continue
      if (!q || v.titre.toLowerCase().includes(q) || v.motsCles.includes(q)) {
        items.push({ id: `nav_${v.id}`, categorie: 'Navigation', titre: v.titre, onglet: v.id })
      }
    }

    if (q.length >= 2) {
      if (ongletsAutorises.includes('actions')) {
        for (const a of donnees.actions) {
          if (a.description.toLowerCase().includes(q)) {
            items.push({
              id: `act_${a.id}`,
              categorie: 'Actions',
              titre: a.description,
              sousTitre: a.echeance ? `Échéance : ${a.echeance}` : 'Plan d’actions',
              onglet: 'actions',
            })
          }
        }
      }
      if (ongletsAutorises.includes('notes')) {
        for (const n of donnees.notes) {
          if (!n.archivee && (n.titre.toLowerCase().includes(q) || (n.contenu ?? '').toLowerCase().includes(q))) {
            items.push({
              id: `note_${n.id}`,
              categorie: 'Notes',
              titre: n.titre,
              sousTitre: n.contenu?.slice(0, 60),
              onglet: 'notes',
            })
          }
        }
      }
      if (ongletsAutorises.includes('equipe')) {
        for (const c of donnees.collaborateurs) {
          if (c.nom.toLowerCase().includes(q) || (c.poste ?? '').toLowerCase().includes(q)) {
            items.push({
              id: `col_${c.id}`,
              categorie: 'Équipe',
              titre: c.nom,
              sousTitre: c.poste || (c.actif ? 'Collaborateur actif' : 'Archivé'),
              onglet: 'equipe',
            })
          }
        }
      }
    }

    return items.slice(0, 12)
  }, [requete, ongletsAutorises, donnees])

  const indexBorne = Math.min(indexActif, Math.max(0, resultats.length - 1))

  const selectionner = (item: ResultatPalette) => {
    onNaviguer(item.onglet)
    setRequete('')
    setIndexActif(0)
    onFermer()
  }

  if (!ouvert) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onFermer}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#D3D8E0] px-4 py-3">
          <Search className="h-4 w-4 text-[#5D6F8F]" />
          <input
            ref={inputRef}
            value={requete}
            onChange={(e) => {
              setRequete(e.target.value)
              setIndexActif(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onFermer()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setIndexActif((i) => Math.min(resultats.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setIndexActif((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter' && resultats[indexBorne]) {
                e.preventDefault()
                selectionner(resultats[indexBorne])
              }
            }}
            placeholder="Aller à une vue, chercher une action, une note, un collègue..."
            className="flex-1 bg-transparent text-sm text-[#223A66] outline-none placeholder:text-[#5D6F8F]"
          />
          <button
            type="button"
            onClick={onFermer}
            className="rounded-md p-1 text-[#5D6F8F] hover:bg-[#F2F4F7] hover:text-[#223A66]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {resultats.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5D6F8F]">
              Aucun résultat pour « {requete} »
            </p>
          ) : (
            resultats.map((item, idx) => {
              const Icone = iconeOnglet(item.onglet)
              const actif = idx === indexBorne
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setIndexActif(idx)}
                  onClick={() => selectionner(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    actif ? 'bg-[#223A66] text-white' : 'text-[#223A66] hover:bg-[#F2F4F7]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icone className={`h-4 w-4 shrink-0 ${actif ? 'text-white' : 'text-[#5D6F8F]'}`} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{item.titre}</p>
                      {item.sousTitre && (
                        <p className={`truncate text-[11px] ${actif ? 'text-white/75' : 'text-[#5D6F8F]'}`}>
                          {item.sousTitre}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        actif ? 'bg-white/20 text-white' : 'bg-[#F2F4F7] text-[#5D6F8F]'
                      }`}
                    >
                      {item.categorie}
                    </span>
                    {actif && <CornerDownLeft className="h-3.5 w-3.5 text-white/80" />}
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#D3D8E0] bg-[#F2F4F7]/60 px-4 py-2 text-[10px] text-[#5D6F8F]">
          <span>↑↓ Naviguer · Entrée Ouvrir · Échap Fermer</span>
          <span className="font-semibold text-[#223A66]">GT Command Palette</span>
        </div>
      </div>
    </div>
  )
}
