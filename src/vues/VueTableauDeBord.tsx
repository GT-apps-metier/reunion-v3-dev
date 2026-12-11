import { useState } from 'react'
import {
  CheckSquare,
  Download,
  Link2,
  Maximize2,
  MessageSquareText,
  Minimize2,
  ShieldAlert,
  Smile,
  StickyNote,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { passerelleVgpActive } from '../services/clientPocketBase'
import { telechargerCsvExcel } from '../services/serviceExportCsv'
import type { DonneesSiteReunions } from '../services/serviceReunions'
import type { OngletNavigation, Site, UtilisateurSession } from '../types/reunions'

interface VueTableauDeBordProps {
  session: UtilisateurSession
  site: Site
  donnees: DonneesSiteReunions
  onNaviguer: (onglet: OngletNavigation) => void
}

/**
 * Cockpit d'animation Point 15 / Com 30 — Version moderne GT Logistics.
 */
export function VueTableauDeBord({ session, site, donnees, onNaviguer }: VueTableauDeBordProps) {
  const [modeTv, setModeTv] = useState(false)
  const [aujourdHui] = useState(() => new Date().toISOString().slice(0, 10))
  const absentsAujourdhui = donnees.conges.filter(
    (c) => c.statut === 'approved' && c.dateDebut <= aujourdHui && c.dateFin >= aujourdHui,
  )
  const dernierRituelSse = donnees.permanences[0]
  const actionsOuvertes = donnees.actions.filter(
    (a) => a.statut === 'pending' || a.statut === 'in_progress',
  )
  const actionsTerminees = donnees.actions.filter((a) => a.statut === 'completed').length
  const tauxCloture =
    donnees.actions.length > 0 ? Math.round((actionsTerminees / donnees.actions.length) * 100) : 100
  const actionsEnRetard = actionsOuvertes.filter((a) => a.echeance && a.echeance < aujourdHui)
  const notesActives = donnees.notes.filter((n) => !n.archivee)
  const congesEnAttente = donnees.conges.filter((c) => c.statut === 'pending')
  const actifs = donnees.collaborateurs.filter((c) => c.actif)

  const moyenneHumeur =
    donnees.humeurs.length > 0
      ? Number(
          (
            donnees.humeurs.slice(0, 20).reduce((acc, h) => acc + h.score, 0) /
            Math.min(20, donnees.humeurs.length)
          ).toFixed(1),
        )
      : null

  const serieHumeur = donnees.humeurs
    .slice(0, 14)
    .reverse()
    .map((h, i) => ({
      index: `#${i + 1}`,
      score: h.score,
    }))

  const derniereReunion = donnees.reunions[0]
  const tauxAbsenteismeJour =
    actifs.length > 0 ? Math.round((absentsAujourdhui.length / actifs.length) * 100) : 0

  const exporterRapportDirection = () => {
    const lignes: Array<Array<string | number>> = [
      ['Site', `${site.nom} (${site.filiale})`],
      ['Date du rapport', aujourdHui],
      ['Effectif actif', actifs.length],
      ['Absents du jour', `${absentsAujourdhui.length} (${tauxAbsenteismeJour}%)`],
      ['Congés en attente N+1', congesEnAttente.length],
      ['Actions totales', donnees.actions.length],
      ['Actions ouvertes', actionsOuvertes.length],
      ['Actions en retard', actionsEnRetard.length],
      ['Taux de clôture actions', `${tauxCloture}%`],
      ['Notes pré-réunion actives', notesActives.length],
      ['Baromètre humeur (moyenne récente)', moyenneHumeur !== null ? `${moyenneHumeur} / 5` : 'N/A'],
      ['Nombre de réunions enregistrées', donnees.reunions.length],
      ['Dernière réunion', derniereReunion ? derniereReunion.date : 'Aucune'],
      ['Dernier thème SSE', dernierRituelSse ? `${dernierRituelSse.semaineDebut}` : 'Non défini'],
    ]
    telechargerCsvExcel(
      `rapport-direction-${site.code.toLowerCase()}-${aujourdHui}.csv`,
      ['Indicateur Pilotage GT', 'Valeur'],
      lignes,
    )
    toast.success('Rapport Direction (CSV Excel) téléchargé')
  }

  return (
    <div className="space-y-6">
      {/* Bannière Hero GT Logistics */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#223A66] to-[#172847] p-6 text-white shadow-md">
        <div className="absolute inset-x-0 top-0 h-1 bg-[#B82F29]" />
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white/90">
              {site.filiale} · {site.nom}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              Cockpit d&apos;animation — Point 15 / Com 30
            </h1>
            <p className="mt-1 text-sm text-white/75">
              Bonjour {session.nom}. Pilotez vos rituels, vos actions et le pouls de votre équipe en
              temps réel.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {session.role !== 'Opérateur / Conducteur' && (
              <button
                type="button"
                onClick={exporterRapportDirection}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Download className="h-4 w-4" />
                Rapport Direction
              </button>
            )}
            <button
              type="button"
              onClick={() => setModeTv((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              {modeTv ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              {modeTv ? 'Quitter Mode TV' : 'Mode Animation TV'}
            </button>
            <button
              type="button"
              onClick={() => onNaviguer('reunions')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B82F29] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C02E26]"
            >
              <MessageSquareText className="h-4 w-4" />
              Démarrer un Point 15
            </button>
            <button
              type="button"
              onClick={() => onNaviguer('planning')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <ShieldAlert className="h-4 w-4" />
              Causeries SSE
            </button>
          </div>
        </div>
      </div>

      {/* Mode Animation TV (lisible à distance sur écran quai) */}
      {modeTv && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-[#223A66] bg-white p-6 shadow-md md:grid-cols-3">
          <div className="rounded-xl bg-[#F2F4F7] p-4">
            <p className="text-xs font-bold uppercase text-[#B82F29]">Thème SSE de la semaine</p>
            <p className="mt-2 text-lg font-bold text-[#223A66]">
              {dernierRituelSse?.themeSse || 'Quart d’heure sécurité'}
            </p>
            {dernierRituelSse?.notes && (
              <p className="mt-1 text-sm text-[#5D6F8F]">{dernierRituelSse.notes}</p>
            )}
          </div>
          <div className="rounded-xl bg-[#F2F4F7] p-4">
            <p className="text-xs font-bold uppercase text-[#223A66]">
              Absents aujourd&apos;hui ({absentsAujourdhui.length})
            </p>
            {absentsAujourdhui.length === 0 ? (
              <p className="mt-2 text-base font-bold text-emerald-700">Équipe au complet ✓</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm font-semibold text-[#B82F29]">
                {absentsAujourdhui.map((c) => (
                  <li key={c.id}>
                    • {donnees.collaborateurs.find((x) => x.id === c.collaborateurId)?.nom ?? '—'}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-xl bg-[#F2F4F7] p-4">
            <p className="text-xs font-bold uppercase text-[#223A66]">Actions prioritaires</p>
            <p className="mt-2 text-2xl font-bold text-[#223A66]">
              {actionsOuvertes.length} ouvertes ·{' '}
              <span className={actionsEnRetard.length > 0 ? 'text-[#B82F29]' : 'text-emerald-700'}>
                {actionsEnRetard.length} retard
              </span>
            </p>
            <p className="mt-1 text-sm text-[#5D6F8F]">
              Humeur équipe : <strong>{moyenneHumeur ?? '—'} / 5</strong>
            </p>
          </div>
        </div>
      )}

      {/* KPIs modernes avec icônes pastel et jauges */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNaviguer('reunions')}
          className="group rounded-2xl border border-[#D3D8E0] bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#223A66] hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5D6F8F]">Réunions</span>
            <span className="rounded-xl bg-[#223A66]/10 p-2 text-[#223A66]">
              <MessageSquareText className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#223A66]">{donnees.reunions.length}</p>
          <p className="mt-1 truncate text-xs text-[#5D6F8F]">
            {derniereReunion ? `Dernière : ${derniereReunion.titre}` : 'Aucun CR enregistré'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNaviguer('actions')}
          className="group rounded-2xl border border-[#D3D8E0] bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#223A66] hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5D6F8F]">
              Plan d&apos;actions
            </span>
            <span className="rounded-xl bg-[#B82F29]/10 p-2 text-[#B82F29]">
              <CheckSquare className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-bold text-[#223A66]">{actionsOuvertes.length}</p>
            <span className="text-xs font-semibold text-[#5D6F8F]">ouvertes · {tauxCloture}% soldé</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${tauxCloture}%` }}
            />
          </div>
          <div className="mt-2">
            <BadgeAlerte
              niveau={actionsEnRetard.length > 0 ? 'critique' : 'conforme'}
              libelle={
                actionsEnRetard.length > 0
                  ? `${actionsEnRetard.length} en retard`
                  : 'Aucune en retard'
              }
              compact
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNaviguer('humeur')}
          className="group rounded-2xl border border-[#D3D8E0] bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#223A66] hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5D6F8F]">
              Baromètre humeur
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
              <Smile className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#223A66]">
            {moyenneHumeur !== null ? `${moyenneHumeur} / 5` : '— / 5'}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
            <div
              className="h-full rounded-full bg-[#223A66]"
              style={{ width: `${moyenneHumeur ? (moyenneHumeur / 5) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#5D6F8F]">{donnees.humeurs.length} retours équipe</p>
        </button>

        <button
          type="button"
          onClick={() => onNaviguer('equipe')}
          className="group rounded-2xl border border-[#D3D8E0] bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#223A66] hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5D6F8F]">
              Équipe active
            </span>
            <span className="rounded-xl bg-sky-50 p-2 text-sky-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#223A66]">{actifs.length}</p>
          <p className="mt-1 text-xs text-[#5D6F8F]">
            {congesEnAttente.length} demande(s) de congé en attente
          </p>
        </button>
      </div>

      {/* Courbe Humeur + Sujets Point 15 + Actions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <TrendingUp className="h-4 w-4 text-[#B82F29]" />
              Tendance humeur équipe
            </h2>
            <button
              type="button"
              onClick={() => onNaviguer('humeur')}
              className="text-xs font-semibold text-[#B82F29] hover:underline"
            >
              Détails
            </button>
          </div>
          {serieHumeur.length < 2 ? (
            <p className="py-10 text-center text-xs text-[#5D6F8F]">
              Ajoutez au moins 2 retours d&apos;humeur pour afficher la tendance.
            </p>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={serieHumeur}>
                  <defs>
                    <linearGradient id="gtHumeurGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#223A66" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#223A66" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="index" tick={{ fontSize: 10, fill: '#5D6F8F' }} />
                  <YAxis domain={[1, 5]} tick={{ fontSize: 10, fill: '#5D6F8F' }} width={24} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#223A66"
                    strokeWidth={2}
                    fill="url(#gtHumeurGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <StickyNote className="h-4 w-4 text-[#B82F29]" />
              Sujets Point 15 ({notesActives.length})
            </h2>
            <button
              type="button"
              onClick={() => onNaviguer('notes')}
              className="text-xs font-semibold text-[#B82F29] hover:underline"
            >
              Tout voir
            </button>
          </div>
          {notesActives.length === 0 ? (
            <p className="text-xs text-[#5D6F8F]">Aucune note pré-réunion en attente.</p>
          ) : (
            <ul className="space-y-2">
              {notesActives.slice(0, 4).map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-[#223A66]">{n.titre}</p>
                  {n.contenu && <p className="mt-0.5 line-clamp-1 text-[#5D6F8F]">{n.contenu}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <CheckSquare className="h-4 w-4 text-[#B82F29]" />
              Actions à suivre ({actionsOuvertes.length})
            </h2>
            <button
              type="button"
              onClick={() => onNaviguer('actions')}
              className="text-xs font-semibold text-[#B82F29] hover:underline"
            >
              Gérer
            </button>
          </div>
          {actionsOuvertes.length === 0 ? (
            <p className="text-xs text-[#5D6F8F]">Toutes les actions sont soldées.</p>
          ) : (
            <ul className="space-y-2">
              {actionsOuvertes.slice(0, 4).map((a) => {
                const enRetard = Boolean(a.echeance && a.echeance < aujourdHui)
                return (
                  <li
                    key={a.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border bg-[#F2F4F7] px-3 py-2 text-xs ${
                      enRetard ? 'border-[#B82F29]/40' : 'border-[#D3D8E0]'
                    }`}
                  >
                    <span className="truncate font-medium text-[#223A66]">{a.description}</span>
                    {enRetard ? (
                      <BadgeAlerte niveau="critique" libelle="Retard" compact />
                    ) : (
                      <span className="shrink-0 text-[11px] text-[#5D6F8F]">{a.echeance || '—'}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Encart Passerelle VGP (lecture seule) */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#223A66]/10 p-2.5 text-[#223A66]">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#223A66]">
              Passerelle App VGP — Conformité Parc (Lecture seule)
            </h2>
            <p className="mt-0.5 text-xs text-[#5D6F8F]">
              Vérifiez pendant votre Point 15 / Com 30 si les contrôles VGP du site sont à jour sans
              quitter l&apos;outil d&apos;animation.
            </p>
          </div>
        </div>
        <BadgeAlerte
          niveau={passerelleVgpActive ? 'conforme' : 'info'}
          libelle={passerelleVgpActive ? 'Passerelle active' : 'Prête à connecter'}
        />
      </div>
    </div>
  )
}
