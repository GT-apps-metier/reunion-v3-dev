import { useState, type FormEvent } from 'react'
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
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
 * Écran de connexion moderne GT Logistics (split-screen sur PC, épuré sur mobile).
 * Aucune mention technique exposée aux utilisateurs métier.
 */
export function EcranConnexionSSO({ sites, onConnexionReussie }: EcranConnexionSSOProps) {
  const [siteId, setSiteId] = useState(sites[0]?.id ?? 'site-principal')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [voirMotDePasse, setVoirMotDePasse] = useState(false)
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
        setErreur('Connexion SSO indisponible pour le moment. Utilisez vos identifiants GT.')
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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#EEF2F7] via-[#F6F8FB] to-[#E5ECF5] p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#D3D8E0] bg-white shadow-2xl md:grid-cols-12">
        {/* Panneau gauche identitaire GT Logistics */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#223A66] via-[#1B3056] to-[#111E38] p-7 text-white md:col-span-5 md:p-8">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-[#B82F29]" />

          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#B82F29] text-lg font-extrabold tracking-tight text-white shadow-lg">
                GT
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/65">
                  Suite Métier
                </p>
                <h1 className="text-lg font-extrabold leading-tight">GT Logistics</h1>
              </div>
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Réunions &amp; Pilotage Terrain
              </span>
              <h2 className="text-2xl font-extrabold leading-snug">
                Animez vos équipes en temps réel.
              </h2>
              <p className="text-xs leading-relaxed text-white/75">
                Portail opérationnel dédié aux rituels Point 15, Com 30, suivi des plans d&apos;actions,
                congés et climat d&apos;équipe sur site.
              </p>
            </div>

            <ul className="hidden space-y-2.5 text-xs text-white/85 md:block">
              {[
                'Studio Point 15 / Com 30 avec chronomètre & dictée',
                'Plans d’actions Kanban & alertes automatiques',
                'Planning congés, modulation & fermetures site',
                'Baromètre humeur terrain & Mode Borne tactile',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 hidden items-center justify-between border-t border-white/10 pt-4 text-[11px] text-white/55 md:flex">
            <span>Portail interne sécurisé</span>
            <span>Groupe GT · v3.0</span>
          </div>
        </div>

        {/* Panneau droit : Formulaire de connexion */}
        <div className="flex flex-col justify-center p-6 sm:p-8 md:col-span-7 md:p-10">
          <div className="mb-6">
            <h2 className="text-xl font-extrabold text-[#223A66]">Connexion à votre espace</h2>
            <p className="mt-1 text-xs text-[#5D6F8F]">
              Sélectionnez votre établissement puis identifiez-vous avec votre compte GT.
            </p>
          </div>

          {erreur && (
            <div className="mb-4 rounded-xl border border-[#B82F29]/30 bg-[#B82F29]/10 px-4 py-3 text-xs font-semibold text-[#B82F29]">
              {erreur}
            </div>
          )}

          <div className="space-y-4">
            {/* Sélecteur d'établissement */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#223A66]">
                <Building2 className="h-3.5 w-3.5 text-[#B82F29]" />
                Site d&apos;exploitation
              </label>
              <select
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] px-3.5 py-2.5 text-sm font-semibold text-[#223A66] transition focus:border-[#223A66] focus:bg-white focus:outline-none"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom} ({s.filiale})
                  </option>
                ))}
              </select>
            </div>

            {/* Bouton SSO Microsoft */}
            <button
              type="button"
              disabled={chargement}
              onClick={() => gererOAuth('Microsoft')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#223A66] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1a2d50] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              Connexion Microsoft Entra ID (GT)
            </button>

            {/* Séparateur propre sans mention technique */}
            <div className="relative py-1 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#D3D8E0]" />
              </div>
              <span className="relative bg-white px-3 text-[11px] font-semibold text-[#5D6F8F]">
                ou par identifiants GT
              </span>
            </div>

            {/* Formulaire Email / Mot de passe */}
            <form onSubmit={gererConnexionEmail} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#223A66]">
                  Email professionnel
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#5D6F8F]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="prenom.nom@gt-logistics.fr"
                    className="w-full rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/50 py-2.5 pl-10 pr-3.5 text-sm text-[#223A66] transition focus:border-[#223A66] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#223A66]">Mot de passe</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#5D6F8F]" />
                  <input
                    type={voirMotDePasse ? 'text' : 'password'}
                    required
                    value={motDePasse}
                    onChange={(e) => setMotDePasse(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/50 py-2.5 pl-10 pr-10 text-sm text-[#223A66] transition focus:border-[#223A66] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setVoirMotDePasse((v) => !v)}
                    aria-label={voirMotDePasse ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-3 top-2.5 rounded-md p-0.5 text-[#5D6F8F] hover:text-[#223A66]"
                  >
                    {voirMotDePasse ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={chargement}
                className="w-full rounded-xl bg-[#B82F29] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#8D001A] disabled:opacity-60"
              >
                {chargement ? 'Connexion en cours...' : 'Se connecter'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
