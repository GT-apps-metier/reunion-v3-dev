import { Building2, LogOut, Menu, Wifi, WifiOff } from 'lucide-react'
import { pocketbaseActif } from '../../services/clientPocketBase'
import type { Site, UtilisateurSession } from '../../types/reunions'

interface EnTeteSiteProps {
  session: UtilisateurSession
  sites: Site[]
  siteActifId: string
  peutChangerSite: boolean
  onChangerSite: (siteId: string) => void
  onDeconnexion: () => void
  onToggleMenuMobile: () => void
}

/**
 * En-tête de site unifié GT Logistics (aligné sur VGP).
 */
export function EnTeteSite({
  session,
  sites,
  siteActifId,
  peutChangerSite,
  onChangerSite,
  onDeconnexion,
  onToggleMenuMobile,
}: EnTeteSiteProps) {
  const siteCourant = sites.find((s) => s.id === siteActifId) ?? sites[0]

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#D3D8E0] bg-white px-4 shadow-xs lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMenuMobile}
          aria-label="Ouvrir la navigation"
          className="rounded-lg border border-[#D3D8E0] p-2 text-[#223A66] hover:bg-[#F2F4F7] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#B82F29]" />
          {peutChangerSite ? (
            <select
              value={siteActifId}
              onChange={(e) => onChangerSite(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1.5 text-sm font-semibold text-[#223A66] focus:border-[#223A66] focus:outline-none"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom} — {s.filiale}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-sm font-bold text-[#223A66]">
              {siteCourant?.nom ?? 'Site GT'}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold sm:inline-flex ${
            pocketbaseActif
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
        >
          {pocketbaseActif ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {pocketbaseActif ? 'PocketBase connecté' : 'Mode local'}
        </span>

        <div className="hidden text-right sm:block">
          <p className="text-xs font-bold text-[#223A66]">{session.nom}</p>
          <p className="text-[11px] text-[#5D6F8F]">{session.role}</p>
        </div>

        <button
          type="button"
          onClick={onDeconnexion}
          title="Déconnexion"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs font-semibold text-[#223A66] transition hover:border-[#B82F29] hover:text-[#B82F29]"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden md:inline">Quitter</span>
        </button>
      </div>
    </header>
  )
}
