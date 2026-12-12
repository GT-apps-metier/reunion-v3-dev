import { Building2, CheckCircle2, Shield, UserCircle2, X } from 'lucide-react'
import { obtenirPermissionsRole, PERMISSIONS_PAR_ROLE } from '../../services/permissionsRoles'
import type {
  Collaborateur,
  RoleUtilisateur,
  Site,
  UtilisateurSession,
} from '../../types/reunions'

interface ModalProfilProps {
  session: UtilisateurSession
  site: Site
  collaborateurs: Collaborateur[]
  peutSimulerRole: boolean
  onChangerRole: (role: RoleUtilisateur) => void
  onLierCollaborateur: (collaborateurId: string | null) => void
  onFermer: () => void
}

const ROLES_DISPONIBLES = Object.keys(PERMISSIONS_PAR_ROLE) as RoleUtilisateur[]

/**
 * Fenêtre de paramétrage du profil utilisateur (alignée sur VGP).
 * Affiche identité, rôle hiérarchique, permissions effectives et liaison fiche collaborateur.
 */
export function ModalProfil({
  session,
  site,
  collaborateurs,
  peutSimulerRole,
  onChangerRole,
  onLierCollaborateur,
  onFermer,
}: ModalProfilProps) {
  const perms = obtenirPermissionsRole(session.role)
  const ficheLiee = collaborateurs.find((c) => c.id === session.collaborateurId) ?? null
  const managerN1 = ficheLiee?.managerId
    ? collaborateurs.find((c) => c.id === ficheLiee.managerId)
    : null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white shadow-xl">
        {/* En-tête GT */}
        <div className="flex items-center justify-between bg-[#223A66] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B82F29] text-sm font-bold">
              {session.nom.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">{session.nom}</h2>
              <p className="text-xs text-white/75">{session.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Rattachement Site & Connexion */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#5D6F8F]">
                <Building2 className="h-3.5 w-3.5 text-[#B82F29]" />
                Établissement
              </p>
              <p className="mt-1 text-sm font-bold text-[#223A66]">{site.nom}</p>
              <p className="text-[11px] text-[#5D6F8F]">{site.filiale}</p>
            </div>

            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#5D6F8F]">
                <Shield className="h-3.5 w-3.5 text-[#223A66]" />
                Niveau hiérarchique
              </p>
              <p className="mt-1 text-sm font-bold text-[#223A66]">{session.role}</p>
              <p className="text-[11px] text-[#5D6F8F]">
                Auth : {session.fournisseurSSO === 'PocketBase' ? 'Compte GT' : session.fournisseurSSO}
              </p>
            </div>
          </div>

          {/* Liaison fiche collaborateur (Organigramme & N+1) */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#223A66]">
              <UserCircle2 className="h-4 w-4 text-[#5D6F8F]" />
              Ma fiche collaborateur (Organigramme &amp; Congés)
            </label>
            {peutSimulerRole ? (
              <select
                value={session.collaborateurId ?? ''}
                onChange={(e) => onLierCollaborateur(e.target.value || null)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm text-[#223A66]"
              >
                <option value="">Non liée</option>
                {collaborateurs
                  .filter((c) => c.actif)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom} — {c.poste}
                    </option>
                  ))}
              </select>
            ) : (
              <div className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm font-semibold text-[#223A66]">
                {ficheLiee ? `${ficheLiee.nom} — ${ficheLiee.poste}` : 'Gérée par votre administrateur'}
              </div>
            )}
            {managerN1 && (
              <p className="mt-1 text-xs text-[#5D6F8F]">
                Manager N+1 rattaché : <strong className="text-[#223A66]">{managerN1.nom}</strong>
              </p>
            )}
          </div>

          {/* Permissions effectives */}
          <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] p-3.5">
            <p className="text-xs font-bold text-[#223A66]">Droits actifs pour ce rôle</p>
            <p className="mt-0.5 text-[11px] text-[#5D6F8F]">{perms.description}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
              {perms.peutAnimerReunion && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Animation Point 15 / SSE
                </span>
              )}
              {perms.peutValiderConges && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Validation Congés (N+1)
                </span>
              )}
              {perms.peutVoirToutesFiliales && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#223A66]/10 px-2.5 py-0.5 font-semibold text-[#223A66]">
                  <CheckCircle2 className="h-3 w-3" /> Vision Multi-Sites
                </span>
              )}
              {perms.peutGererSites && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#B82F29]/10 px-2.5 py-0.5 font-semibold text-[#B82F29]">
                  <CheckCircle2 className="h-3 w-3" /> Admin Siège &amp; Audit
                </span>
              )}
            </div>
          </div>

          {/* Sélecteur de prévisualisation de rôle (utile pour Super Admin / démonstrations DSI) */}
          {peutSimulerRole && (
            <div className="rounded-xl border border-[#223A66]/20 bg-[#223A66]/5 p-3.5">
              <label className="mb-1.5 block text-xs font-bold text-[#223A66]">
                Prévisualiser l&apos;interface selon un niveau hiérarchique (Super Admin)
              </label>
              <select
                value={session.role}
                onChange={(e) => onChangerRole(e.target.value as RoleUtilisateur)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-white px-3 py-2 text-sm font-semibold text-[#223A66]"
              >
                {ROLES_DISPONIBLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onFermer}
              className="rounded-lg bg-[#223A66] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a2d50]"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
