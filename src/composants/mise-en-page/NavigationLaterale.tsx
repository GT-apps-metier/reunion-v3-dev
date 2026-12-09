import type { ComponentType } from 'react'
import {
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Smile,
  StickyNote,
  Users,
  X,
} from 'lucide-react'
import type { OngletNavigation } from '../../types/reunions'

interface NavigationLateraleProps {
  ongletActif: OngletNavigation
  ongletsAutorises: OngletNavigation[]
  ouvertMobile: boolean
  onSelectionner: (onglet: OngletNavigation) => void
  onFermerMobile: () => void
  badges?: Partial<Record<OngletNavigation, number>>
}

const ITEMS_NAVIGATION: {
  id: OngletNavigation
  libelle: string
  sousTitre?: string
  icone: ComponentType<{ className?: string }>
}[] = [
  { id: 'tableau_de_bord', libelle: 'Cockpit Point 15', sousTitre: 'Vue animation', icone: LayoutDashboard },
  { id: 'reunions', libelle: 'Réunions & CR', sousTitre: 'Point 15 / Com 30', icone: MessageSquareText },
  { id: 'actions', libelle: "Plan d'actions", icone: CheckSquare },
  { id: 'notes', libelle: 'Notes pré-réunion', icone: StickyNote },
  { id: 'humeur', libelle: 'Baromètre humeur', icone: Smile },
  { id: 'equipe', libelle: 'Équipe', icone: Users },
  { id: 'conges', libelle: 'Congés & Absences', icone: CalendarDays },
  { id: 'planning', libelle: 'Planning & Permanences', icone: CalendarClock },
  { id: 'consommables', libelle: 'Besoins terrain', icone: Package },
  { id: 'admin_sites', libelle: 'Admin Multi-Sites', icone: Building2 },
]

/**
 * Navigation latérale unifiée GT Logistics (identique au socle VGP).
 */
export function NavigationLaterale({
  ongletActif,
  ongletsAutorises,
  ouvertMobile,
  onSelectionner,
  onFermerMobile,
  badges = {},
}: NavigationLateraleProps) {
  const itemsVisibles = ITEMS_NAVIGATION.filter((item) => ongletsAutorises.includes(item.id))

  const contenu = (
    <div className="flex h-full flex-col bg-[#223A66] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B82F29] text-sm font-bold shadow">
            GT
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">Réunions GT</p>
            <p className="text-[11px] text-white/70">Point 15 · Com 30</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onFermerMobile}
          aria-label="Fermer le menu"
          className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {itemsVisibles.map((item) => {
          const Icone = item.icone
          const actif = ongletActif === item.id
          const nb = badges[item.id] ?? 0
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectionner(item.id)
                onFermerMobile()
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                actif
                  ? 'bg-[#B82F29] font-semibold text-white shadow-xs'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icone className="h-4 w-4 shrink-0" />
                <span>{item.libelle}</span>
              </span>
              {nb > 0 && (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white">
                  {nb}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="border-t border-white/10 px-4 py-3 text-[11px] text-white/60">
        Suite Métier GT Logistics · v3.0
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{contenu}</aside>
      {ouvertMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{contenu}</div>
          <div className="flex-1 bg-black/40" onClick={onFermerMobile} />
        </div>
      )}
    </>
  )
}
