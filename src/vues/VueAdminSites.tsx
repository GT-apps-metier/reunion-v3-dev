import { useState, type FormEvent } from 'react'
import { Building2, Plus, RefreshCw, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import type { EntreeAudit, Site } from '../types/reunions'

interface VueAdminSitesProps {
  sites: Site[]
  audits: EntreeAudit[]
  onAjouterSite: (site: Site) => void
}

/**
 * Administration Siège / Multi-Sites, Configuration Microsoft 365 & Journal d'Audit DSI.
 */
export function VueAdminSites({ sites, audits, onAjouterSite }: VueAdminSitesProps) {
  const [nom, setNom] = useState('')
  const [code, setCode] = useState('')
  const [filiale, setFiliale] = useState('GT Logistics')
  const [ville, setVille] = useState('')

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
    </div>
  )
}
