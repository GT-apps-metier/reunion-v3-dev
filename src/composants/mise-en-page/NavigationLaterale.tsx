import { memo, useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Smile,
  StickyNote,
  Users,
  X,
} from 'lucide-react'
import { pocketbaseActif } from '../../services/clientPocketBase'
import type { OngletNavigation } from '../../types/reunions'

interface NavigationLateraleProps {
  ongletActif: OngletNavigation
  ongletsAutorises: OngletNavigation[]
  ouvertMobile: boolean
  onSelectionner: (onglet: OngletNavigation) => void
  onFermerMobile: () => void
  badges?: Partial<Record<OngletNavigation, number>>
}

interface ItemNavigation {
  id: OngletNavigation
  libelle: string
  icone: ComponentType<{ className?: string }>
}

interface SectionNavigation {
  titre: string
  items: ItemNavigation[]
}

const SECTIONS_NAVIGATION: SectionNavigation[] = [
  {
    titre: 'Animation',
    items: [
      { id: 'tableau_de_bord', libelle: 'Cockpit Point 15', icone: LayoutDashboard },
      { id: 'reunions', libelle: 'Réunions & CR', icone: MessageSquareText },
      { id: 'actions', libelle: "Plan d'actions", icone: CheckSquare },
      { id: 'notes', libelle: 'Notes pré-réunion', icone: StickyNote },
    ],
  },
  {
    titre: 'Équipe & Terrain',
    items: [
      { id: 'equipe', libelle: 'Équipe', icone: Users },
      { id: 'conges', libelle: 'Congés & Absences', icone: CalendarDays },
      { id: 'humeur', libelle: 'Baromètre humeur', icone: Smile },
      { id: 'planning', libelle: 'Rituels & SSE', icone: CalendarClock },
      { id: 'consommables', libelle: 'Besoins terrain', icone: Package },
    ],
  },
  {
    titre: 'Administration',
    items: [{ id: 'admin_sites', libelle: 'Admin Multi-Sites', icone: Building2 }],
  },
]

const CLE_STORAGE_REPLIE = 'gt_reunions_menu_replie'

function lireEtatReplie(): boolean {
  try {
    return localStorage.getItem(CLE_STORAGE_REPLIE) === '1'
  } catch {
    return false
  }
}

/**
 * Navigation latérale unifiée GT Logistics — repliable sur PC (Ctrl+B),
 * organisée par sections et animée de façon fluide (GPU) sur mobile/tablette.
 */
export const NavigationLaterale = memo(function NavigationLaterale({
  ongletActif,
  ongletsAutorises,
  ouvertMobile,
  onSelectionner,
  onFermerMobile,
  badges = {},
}: NavigationLateraleProps) {
  const [replie, setReplie] = useState<boolean>(lireEtatReplie)

  const basculerReplie = () => {
    setReplie((prev) => {
      const suivant = !prev
      try {
        localStorage.setItem(CLE_STORAGE_REPLIE, suivant ? '1' : '0')
      } catch {
        // Ignore quota localStorage
      }
      return suivant
    })
  }

  // Raccourcis clavier : Ctrl+B (replier/déplier sur PC) & Échap (fermer le tiroir mobile)
  useEffect(() => {
    const gererTouche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        basculerReplie()
      } else if (e.key === 'Escape' && ouvertMobile) {
        onFermerMobile()
      }
    }
    window.addEventListener('keydown', gererTouche)
    return () => window.removeEventListener('keydown', gererTouche)
  }, [ouvertMobile, onFermerMobile])

  const sectionsVisibles = useMemo(
    () =>
      SECTIONS_NAVIGATION.map((section) => ({
        ...section,
        items: section.items.filter((item) => ongletsAutorises.includes(item.id)),
      })).filter((section) => section.items.length > 0),
    [ongletsAutorises],
  )

  const rendreContenu = (estCompact: boolean, estMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#223A66] text-white select-none">
      {/* En-tête Logo + Bouton replier/fermer */}
      <div
        className={`flex h-16 items-center border-b border-white/10 ${
          estCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B82F29] text-sm font-bold shadow"
            title="Réunions GT — Point 15 · Com 30"
          >
            GT
          </div>
          {!estCompact && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight">Réunions GT</p>
              <p className="truncate text-[11px] text-white/70">Point 15 · Com 30</p>
            </div>
          )}
        </div>

        {estMobile ? (
          <button
            type="button"
            onClick={onFermerMobile}
            aria-label="Fermer le menu"
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !estCompact && (
            <button
              type="button"
              onClick={basculerReplie}
              title="Replier le menu (Ctrl+B)"
              aria-label="Replier le menu"
              className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Bouton déplier quand le menu PC est en mode compact */}
      {!estMobile && estCompact && (
        <div className="flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={basculerReplie}
            title="Déplier le menu (Ctrl+B)"
            aria-label="Déplier le menu"
            className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation par sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto p-2.5">
        {sectionsVisibles.map((section, idx) => (
          <div key={section.titre} className="space-y-1">
            {!estCompact ? (
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                {section.titre}
              </p>
            ) : (
              idx > 0 && <div className="mx-2 my-2 border-t border-white/10" />
            )}

            {section.items.map((item) => {
              const Icone = item.icone
              const actif = ongletActif === item.id
              const nb = badges[item.id] ?? 0
              return (
                <button
                  key={item.id}
                  type="button"
                  title={estCompact ? `${item.libelle}${nb > 0 ? ` (${nb})` : ''}` : undefined}
                  onClick={() => {
                    onSelectionner(item.id)
                    if (estMobile) onFermerMobile()
                  }}
                  className={`group relative flex w-full items-center rounded-lg text-left text-sm transition-all duration-150 ${
                    estCompact
                      ? 'justify-center px-2 py-2.5'
                      : 'justify-between px-3 py-2'
                  } ${
                    actif
                      ? 'bg-[#B82F29] font-semibold text-white shadow-xs'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 overflow-hidden">
                    <Icone
                      className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                        actif ? 'scale-105' : 'group-hover:scale-105'
                      }`}
                    />
                    {!estCompact && <span className="truncate">{item.libelle}</span>}
                  </span>

                  {nb > 0 &&
                    (estCompact ? (
                      <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B82F29] px-1 text-[9px] font-bold text-white ring-2 ring-[#223A66]">
                        {nb > 9 ? '9+' : nb}
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          actif ? 'bg-white/25 text-white' : 'bg-white/15 text-white'
                        }`}
                      >
                        {nb}
                      </span>
                    ))}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Pied de menu : statut temps réel + version */}
      <div
        className={`border-t border-white/10 py-3 text-[11px] text-white/60 ${
          estCompact ? 'flex justify-center px-2' : 'px-4'
        }`}
      >
        <div
          className="flex items-center gap-2"
          title={pocketbaseActif ? 'Synchronisation temps réel active' : 'Mode local'}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              pocketbaseActif ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-amber-400'
            }`}
          />
          {!estCompact && (
            <span className="truncate">
              {pocketbaseActif ? 'Temps réel · GT v3.0' : 'Mode local · GT v3.0'}
            </span>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Barre latérale PC avec transition fluide de largeur */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 ease-out lg:block ${
          replie ? 'w-[72px]' : 'w-64'
        }`}
      >
        {rendreContenu(replie, false)}
      </aside>

      {/* Tiroir Mobile / Tablette avec glissement GPU fluide + fond flouté */}
      <div
        aria-hidden={!ouvertMobile}
        className={`fixed inset-0 z-50 flex transition-opacity duration-200 lg:hidden ${
          ouvertMobile ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className={`w-64 shrink-0 shadow-2xl transition-transform duration-200 ease-out will-change-transform ${
            ouvertMobile ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {rendreContenu(false, true)}
        </div>
        <div
          className="flex-1 bg-black/45 backdrop-blur-[2px]"
          onClick={onFermerMobile}
        />
      </div>
    </>
  )
})
