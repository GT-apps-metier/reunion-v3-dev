import { useEffect, useState, type FormEvent } from 'react'
import { Building2, Plus, RefreshCw, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { ModalConfirmation } from '../composants/communs/ModalConfirmation'
import { pb, pocketbaseActif } from '../services/clientPocketBase'
import { PERMISSIONS_PAR_ROLE } from '../services/permissionsRoles'
import type { Collaborateur, EntreeAudit, RoleUtilisateur, Site } from '../types/reunions'

interface CompteUtilisateur {
  id: string
  name: string
  email: string
  role: string
  siteId: string
  collaborateurId: string
}

interface VueAdminSitesProps {
  sites: Site[]
  audits: EntreeAudit[]
  collaborateurs: Collaborateur[]
  estSuperAdmin: boolean
  onAjouterSite: (site: Site) => void
}

const ROLES_GT = Object.keys(PERMISSIONS_PAR_ROLE) as RoleUtilisateur[]

/**
 * Administration Siège / Multi-Sites, Gestion des Comptes Utilisateurs & Journal d'Audit DSI.
 */
export function VueAdminSites({
  sites,
  audits,
  collaborateurs,
  estSuperAdmin,
  onAjouterSite,
}: VueAdminSitesProps) {
  const [nom, setNom] = useState('')
  const [code, setCode] = useState('')
  const [filiale, setFiliale] = useState('GT Logistics')
  const [ville, setVille] = useState('')

  // Gestion des vrais comptes utilisateurs (Super Admin)
  const [comptes, setComptes] = useState<CompteUtilisateur[]>([])
  const [uNom, setUNom] = useState('')
  const [uEmail, setUEmail] = useState('')
  const [uMdp, setUMdp] = useState('')
  const [uRole, setURole] = useState<RoleUtilisateur>('Manager de site')
  const [uSiteId, setUSiteId] = useState(sites[0]?.id ?? 'siege-gt')
  const [uCollabId, setUCollabId] = useState('')
  const [creationEnCours, setCreationEnCours] = useState(false)
  const [compteASupprimer, setCompteASupprimer] = useState<CompteUtilisateur | null>(null)

  const chargerComptes = async () => {
    if (!pocketbaseActif || !pb || !estSuperAdmin) return
    try {
      const res = await pb.collection('users').getFullList({ sort: 'name' })
      setComptes(
        res.map((r) => ({
          id: r.id,
          name: String(r.name ?? ''),
          email: String(r.email ?? ''),
          role: String(r.role ?? "Chef d'équipe"),
          siteId: String(r.siteId ?? ''),
          collaborateurId: String(r.collaborateurId ?? ''),
        })),
      )
    } catch {
      // Ignore si droits insuffisants
    }
  }

  useEffect(() => {
    if (!pocketbaseActif || !pb || !estSuperAdmin) return
    let actif = true
    void pb
      .collection('users')
      .getFullList({ sort: 'name' })
      .then((res) => {
        if (!actif) return
        setComptes(
          res.map((r) => ({
            id: r.id,
            name: String(r.name ?? ''),
            email: String(r.email ?? ''),
            role: String(r.role ?? "Chef d'équipe"),
            siteId: String(r.siteId ?? ''),
            collaborateurId: String(r.collaborateurId ?? ''),
          })),
        )
      })
      .catch(() => {})
    return () => {
      actif = false
    }
  }, [estSuperAdmin])

  const gererCreationCompte = async (e: FormEvent) => {
    e.preventDefault()
    if (!pocketbaseActif || !pb || !uEmail.trim() || uMdp.length < 8) {
      toast.error('Mot de passe de 8 caractères minimum requis.')
      return
    }
    setCreationEnCours(true)
    try {
      await pb.collection('users').create({
        name: uNom.trim() || uEmail.split('@')[0],
        email: uEmail.trim(),
        emailVisibility: true,
        password: uMdp,
        passwordConfirm: uMdp,
        role: uRole,
        siteId: uSiteId,
        collaborateurId: uCollabId || '',
      })
      toast.success(`Compte GT créé pour ${uEmail.trim()} (${uRole})`)
      setUNom('')
      setUEmail('')
      setUMdp('')
      setUCollabId('')
      await chargerComptes()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la création du compte.')
    } finally {
      setCreationEnCours(false)
    }
  }

  const confirmerSuppressionCompte = async () => {
    if (!pocketbaseActif || !pb || !compteASupprimer) return
    await pb.collection('users').delete(compteASupprimer.id)
    toast.info(`Compte ${compteASupprimer.email} supprimé`)
    setCompteASupprimer(null)
    await chargerComptes()
  }

  const gererAjoutSite = (e: FormEvent) => {
    e.preventDefault()
    if (!nom.trim() || !code.trim()) return
    onAjouterSite({
      id: `site-${code.trim().toLowerCase()}-${Date.now().toString(36)}`,
      nom: nom.trim(),
      code: code.trim().toUpperCase(),
      filiale: filiale.trim() || 'GT Logistics',
      ville: ville.trim(),
      actif: true,
    })
    toast.success(`Établissement « ${nom.trim()} » ajouté à l'instance Siège`)
    setNom('')
    setCode('')
    setVille('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">
          Configuration Siège · Microsoft 365 &amp; Multi-Sites
        </h1>
        <p className="text-xs text-[#5D6F8F]">
          L&apos;instance démarre toujours sur le Siège, puis déploie les sites et équipes depuis
          Microsoft 365 (Entra ID) ou par ajout manuel.
        </p>
      </div>

      {/* Gestion des Comptes Utilisateurs GT (réservé Super Admin) */}
      {estSuperAdmin && (
        <div className="space-y-4 rounded-2xl border border-[#223A66]/30 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
                <Users className="h-4 w-4 text-[#B82F29]" />
                Gestion des Comptes Utilisateurs ({comptes.length})
              </h2>
              <p className="text-xs text-[#5D6F8F]">
                Créez de vrais comptes d&apos;accès (Manager, Chef d&apos;équipe, Opérateur…) rattachés à leur établissement et leur fiche.
              </p>
            </div>
          </div>

          <form onSubmit={gererCreationCompte} className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
            <input
              required
              value={uNom}
              onChange={(e) => setUNom(e.target.value)}
              placeholder="Nom complet *"
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-xs text-[#223A66] md:col-span-3"
            />
            <input
              type="email"
              required
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              placeholder="Email pro *"
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-xs text-[#223A66] md:col-span-3"
            />
            <input
              type="password"
              required
              minLength={8}
              value={uMdp}
              onChange={(e) => setUMdp(e.target.value)}
              placeholder="Mot de passe (8 car. min) *"
              className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-xs text-[#223A66] md:col-span-3"
            />
            <select
              value={uRole}
              onChange={(e) => setURole(e.target.value as RoleUtilisateur)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-xs font-semibold text-[#223A66] md:col-span-3"
            >
              {ROLES_GT.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={uSiteId}
              onChange={(e) => setUSiteId(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-xs font-semibold text-[#223A66] md:col-span-4"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  Site : {s.nom}
                </option>
              ))}
            </select>
            <select
              value={uCollabId}
              onChange={(e) => setUCollabId(e.target.value)}
              className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-xs text-[#223A66] md:col-span-5"
            >
              <option value="">Fiche collaborateur liée (optionnel)...</option>
              {collaborateurs
                .filter((c) => c.actif)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.poste})
                  </option>
                ))}
            </select>
            <button
              type="submit"
              disabled={creationEnCours}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-xs font-bold text-white hover:bg-[#8D001A] disabled:opacity-60 md:col-span-3"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Créer le compte
            </button>
          </form>

          {comptes.length > 0 && (
            <div className="divide-y divide-[#F2F4F7] rounded-xl border border-[#D3D8E0]">
              {comptes.map((c) => {
                const nomSite = sites.find((s) => s.id === c.siteId)?.nom ?? c.siteId
                return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#223A66]">
                        {c.name || c.email}{' '}
                        <span className="font-normal text-[#5D6F8F]">({c.email})</span>
                      </p>
                      <p className="text-[11px] text-[#5D6F8F]">
                        Rôle : <strong>{c.role}</strong> · Site : <strong>{nomSite || 'Siège'}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCompteASupprimer(c)}
                      title="Supprimer ce compte"
                      className="rounded-lg p-1.5 text-[#5D6F8F] hover:bg-[#B82F29]/10 hover:text-[#B82F29]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Panneau Stratégie Microsoft 365 */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
            <RefreshCw className="h-4 w-4 text-[#B82F29]" />
            Synchronisation Annuaire Microsoft 365 (Entra ID)
          </h2>
          <p className="mt-1 text-xs text-[#5D6F8F]">
            Rapproche automatiquement les nouveaux collaborateurs créés sans licence 365 dès que le
            groupe leur attribue un compte, en mettant à jour leur Manager et Chef d&apos;équipe.
          </p>
        </div>
        <BadgeAlerte niveau="info" libelle="Prêt pour Microsoft Graph" />
      </div>

      {/* Ajout dynamique d'établissement */}
      <form
        onSubmit={gererAjoutSite}
        className="grid grid-cols-1 gap-2 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs md:grid-cols-12"
      >
        <input
          required
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder="Nom du site / équipe..."
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-4"
        />
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (ex. S01)"
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <input
          value={filiale}
          onChange={(e) => setFiliale(e.target.value)}
          placeholder="Filiale"
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <input
          value={ville}
          onChange={(e) => setVille(e.target.value)}
          placeholder="Ville"
          className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
        >
          <Plus className="h-4 w-4" />
          Créer site
        </button>
      </form>

      {/* Liste des sites */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {sites.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <Building2 className="h-5 w-5 text-[#223A66]" />
              <div>
                <p className="text-sm font-bold text-[#223A66]">{s.nom}</p>
                <p className="text-xs text-[#5D6F8F]">
                  {s.filiale} · Code {s.code} {s.ville ? `· ${s.ville}` : ''}
                </p>
              </div>
            </div>
            <BadgeAlerte
              niveau={s.actif ? 'conforme' : 'attention'}
              libelle={s.actif ? 'Actif' : 'Inactif'}
              compact
            />
          </div>
        ))}
      </div>

      {/* Audit DSI */}
      <div className="rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#223A66]">
          <ShieldCheck className="h-4 w-4 text-[#B82F29]" />
          Journal d&apos;audit sécurité ({audits.length})
        </h2>
        {audits.length === 0 ? (
          <p className="text-xs text-[#5D6F8F]">Aucune entrée d&apos;audit enregistrée sur ce site.</p>
        ) : (
          <div className="space-y-2">
            {audits.slice(0, 20).map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-xs"
              >
                <span>
                  <strong className="text-[#223A66]">{a.utilisateur}</strong> ({a.role}) —{' '}
                  {a.action} : <em>{a.cible}</em>
                </span>
                <span className="text-[11px] text-[#5D6F8F]">
                  {a.horodatage.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalConfirmation
        ouvert={Boolean(compteASupprimer)}
        titre="Supprimer le compte utilisateur"
        message={
          compteASupprimer
            ? `Voulez-vous supprimer définitivement le compte GT de ${compteASupprimer.email} ?`
            : ''
        }
        libelleConfirmer="Supprimer le compte"
        onAnnuler={() => setCompteASupprimer(null)}
        onConfirmer={confirmerSuppressionCompte}
      />
    </div>
  )
}
