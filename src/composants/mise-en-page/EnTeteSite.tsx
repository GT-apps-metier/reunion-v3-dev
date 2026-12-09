import { Building2, LogOut, Menu } from 'lucide-react'
import { pocketbaseActif } from '../../services/clientPocketBase'
import type { Site, UtilisateurSession } from '../../types/reunions'

interface EnTeteSiteProps {
  session: UtilisateurSession
  sites: Site[]
  siteActifId: string
  peutChangerSite: boolean
  onChangerSite: (siteId: string) => void
  onOuvrirProfil: () => void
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
  onOuvrirProfil,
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

      <div className="flex shrink-0 items-center gap-3">
        <span
          title={
            pocketbaseActif
              ? 'Serveur de données connecté (temps réel)'
              : 'Mode local (hors serveur)'
          }
          className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-1 text-[11px] font-semibold text-[#5D6F8F] sm:inline-flex"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              pocketbaseActif ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {pocketbaseActif ? 'En ligne' : 'Local'}
        </span>

        <button
          type="button"
          onClick={onOuvrirProfil}
          title="Paramétrer mon profil et niveau hiérarchique"
          className="hidden whitespace-nowrap rounded-lg px-2 py-1 text-right transition hover:bg-[#F2F4F7] sm:block"
        >
          <p className="text-xs font-bold leading-tight text-[#223A66]">{session.nom}</p>
          <p className="text-[11px] leading-tight text-[#5D6F8F]">{session.role}</p>
        </button>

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
