import { useState, type FormEvent } from 'react'
import { Building2, Lock, Mail, ShieldCheck } from 'lucide-react'
import {
  connecterEmailPocketBase,
  connecterOAuthPocketBase,
  pocketbaseActif,
} from '../../services/clientPocketBase'
import type { Site, UtilisateurSession } from '../../types/reunions'

interface EcranConnexionSSOProps {
  sites: Site[]
  onConnexionReussie: (session: UtilisateurSession) => void
}

/**
 * Écran de connexion unifié GT Logistics (identique au socle VGP).
 * Supporte Microsoft Entra ID, Google OAuth2, Email PocketBase (+ _superusers) et mode démo local.
 */
export function EcranConnexionSSO({ sites, onConnexionReussie }: EcranConnexionSSOProps) {
  const [siteId, setSiteId] = useState(sites[0]?.id ?? 'site-principal')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [tentativesEchouees, setTentativesEchouees] = useState(0)
  const [verrouilleJusqua, setVerrouilleJusqua] = useState<number>(0)

  const gererOAuth = async (fournisseur: 'Microsoft' | 'Google') => {
    setErreur(null)
    setChargement(true)
    try {
      const session = await connecterOAuthPocketBase(fournisseur, siteId)
      if (session) {
        onConnexionReussie(session)
      } else {
        setErreur('PocketBase non configuré : utilisez la connexion démo ou définissez VITE_POCKETBASE_URL.')
      }
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Échec de la connexion SSO.')
    } finally {
      setChargement(false)
    }
  }

  const gererConnexionEmail = async (e: FormEvent) => {
    e.preventDefault()
    if (Date.now() < verrouilleJusqua) {
      const sec = Math.ceil((verrouilleJusqua - Date.now()) / 1000)
      setErreur(`Trop de tentatives échouées. Réessayez dans ${sec} seconde(s).`)
      return
    }
    setErreur(null)
    setChargement(true)
    try {
      if (pocketbaseActif) {
        const session = await connecterEmailPocketBase(email, motDePasse, siteId)
        if (session) {
          setTentativesEchouees(0)
          onConnexionReussie(session)
        }
      } else {
        onConnexionReussie({
          nom: email.split('@')[0] || 'Manager GT',
          email: email || 'manager@gt-logistics.fr',
          fournisseurSSO: 'Démo',
          siteId,
          role: 'Manager de site',
        })
      }
    } catch (err) {
      const nb = tentativesEchouees + 1
      setTentativesEchouees(nb)
      if (nb >= 5) {
        setVerrouilleJusqua(Date.now() + 30_000)
        setTentativesEchouees(0)
        setErreur('5 échecs consécutifs : connexion temporairement verrouillée pendant 30 secondes.')
      } else {
        setErreur(err instanceof Error ? err.message : 'Identifiants invalides.')
      }
    } finally {
      setChargement(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2F4F7] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#D3D8E0] bg-white shadow-lg">
        <div className="bg-[#223A66] px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#B82F29] font-bold text-white shadow">
              GT
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">GT Logistics — Réunions &amp; Pilotage</h1>
              <p className="text-xs text-white/75">Animation Point 15 · Com 30 · Plans d&apos;actions</p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {erreur && (
            <div className="rounded-lg border border-[#B82F29]/30 bg-[#B82F29]/10 px-3.5 py-2.5 text-xs font-medium text-[#B82F29]">
              {erreur}
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#223A66]">
              <Building2 className="h-3.5 w-3.5 text-[#5D6F8F]" />
              Site d&apos;exploitation
            </label>
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-sm text-[#223A66] focus:border-[#223A66] focus:bg-white focus:outline-none"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom} ({s.filiale})
                </option>
              ))}
            </select>
          </div>

          {pocketbaseActif && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={chargement}
                onClick={() => gererOAuth('Microsoft')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#223A66] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1a2d50] disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                Connexion Microsoft Entra ID (GT)
              </button>
              <div className="relative py-1 text-center text-[11px] text-[#5D6F8F]">
                <span className="bg-white px-2">ou par identifiants PocketBase</span>
              </div>
            </div>
          )}

          <form onSubmit={gererConnexionEmail} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Email professionnel</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5D6F8F]" />
                <input
                  type="email"
                  required={pocketbaseActif}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@gt-logistics.fr"
                  className="w-full rounded-lg border border-[#D3D8E0] py-2 pl-9 pr-3 text-sm text-[#223A66] focus:border-[#223A66] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#223A66]">Mot de passe</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5D6F8F]" />
                <input
                  type="password"
                  required={pocketbaseActif}
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#D3D8E0] py-2 pl-9 pr-3 text-sm text-[#223A66] focus:border-[#223A66] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={chargement}
              className="w-full rounded-lg bg-[#B82F29] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8D001A] disabled:opacity-50"
            >
              {chargement
                ? 'Connexion en cours...'
                : pocketbaseActif
                  ? 'Se connecter'
                  : 'Accéder en mode local (Démo)'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
