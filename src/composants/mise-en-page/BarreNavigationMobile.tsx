import { CalendarDays, CheckSquare, LayoutDashboard, Menu, Smile } from 'lucide-react'
import type { OngletNavigation } from '../../types/reunions'

interface BarreNavigationMobileProps {
  ongletActif: OngletNavigation
  ongletsAutorises: OngletNavigation[]
  badges?: Partial<Record<OngletNavigation, number>>
  onSelectionner: (onglet: OngletNavigation) => void
  onOuvrirMenu: () => void
}

const RACCOURCIS_MOBILE: {
  id: OngletNavigation
  libelle: string
  icone: typeof LayoutDashboard
}[] = [
  { id: 'tableau_de_bord', libelle: 'Cockpit', icone: LayoutDashboard },
  { id: 'actions', libelle: 'Actions', icone: CheckSquare },
  { id: 'conges', libelle: 'Congés', icone: CalendarDays },
  { id: 'humeur', libelle: 'Humeur', icone: Smile },
]

/**
 * Barre de navigation basse type app mobile native (visible uniquement sur smartphone/tablette).
 */
export function BarreNavigationMobile({
  ongletActif,
  ongletsAutorises,
  badges = {},
  onSelectionner,
  onOuvrirMenu,
}: BarreNavigationMobileProps) {
  const items = RACCOURCIS_MOBILE.filter((i) => ongletsAutorises.includes(i.id))

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[#D3D8E0] bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden">
      {items.map((item) => {
        const Icone = item.icone
        const actif = ongletActif === item.id
        const nb = badges[item.id] ?? 0
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectionner(item.id)}
            className={`relative flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-semibold transition ${
              actif ? 'text-[#B82F29]' : 'text-[#5D6F8F]'
            }`}
          >
            <Icone className={`h-5 w-5 ${actif ? 'scale-105' : ''}`} />
            <span>{item.libelle}</span>
            {nb > 0 && (
              <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B82F29] px-1 text-[9px] font-bold text-white">
                {nb > 9 ? '9+' : nb}
              </span>
            )}
          </button>
        )
      })}

      <button
        type="button"
        onClick={onOuvrirMenu}
        className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-semibold text-[#5D6F8F]"
      >
        <Menu className="h-5 w-5" />
        <span>Plus</span>
      </button>
    </nav>
  )
}
