import { CheckSquare, Link2, MessageSquareText, Smile, StickyNote, Users } from 'lucide-react'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { passerelleVgpActive } from '../services/clientPocketBase'
import type { DonneesSiteReunions } from '../services/serviceReunions'
import type { OngletNavigation, Site, UtilisateurSession } from '../types/reunions'

interface VueTableauDeBordProps {
  session: UtilisateurSession
  site: Site
  donnees: DonneesSiteReunions
  onNaviguer: (onglet: OngletNavigation) => void
}

/**
 * Cockpit d'animation Point 15 / Com 30 — Socle GT Logistics unifié.
 */
export function VueTableauDeBord({ session, site, donnees, onNaviguer }: VueTableauDeBordProps) {
  const aujourdHui = new Date().toISOString().slice(0, 10)
  const actionsOuvertes = donnees.actions.filter(
    (a) => a.statut === 'pending' || a.statut === 'in_progress',
  )
  const actionsEnRetard = actionsOuvertes.filter((a) => a.echeance && a.echeance < aujourdHui)
  const notesActives = donnees.notes.filter((n) => !n.archivee)
  const congesEnAttente = donnees.conges.filter((c) => c.statut === 'pending')
  const moyenneHumeur =
    donnees.humeurs.length > 0
      ? (
          donnees.humeurs.slice(0, 20).reduce((acc, h) => acc + h.score, 0) /
          Math.min(20, donnees.humeurs.length)
        ).toFixed(1)
      : null
  const derniereReunion = donnees.reunions[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5D6F8F]">
            {site.filiale} · {site.nom}
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-[#223A66]">
            Cockpit d&apos;animation — Point 15 / Com 30
          </h1>
          <p className="mt-1 text-sm text-[#5D6F8F]">
            Bonjour {session.nom}. Tous vos indicateurs d&apos;équipe prêts pour animer le point du jour.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNaviguer('reunions')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8D001A]"
          >
            <MessageSquareText className="h-4 w-4" />
            Nouveau Point 15 / Com 30
          </button>
          <button
            type="button"
            onClick={() => onNaviguer('actions')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-4 py-2 text-sm font-semibold text-[#223A66] transition hover:border-[#223A66]"
          >
            <CheckSquare className="h-4 w-4" />
            Plan d&apos;actions
          </button>
        </div>
      </div>

      {/* KPIs temps réel */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNaviguer('reunions')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs transition hover:border-[#223A66]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#5D6F8F]">Réunions</span>
            <MessageSquareText className="h-4 w-4 text-[#223A66]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#223A66]">{donnees.reunions.length}</p>
          <p className="mt-1 truncate text-xs text-[#5D6F8F]">
            {derniereReunion ? `Dernière : ${derniereReunion.titre}` : 'Aucun CR enregistré'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNaviguer('actions')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs transition hover:border-[#223A66]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#5D6F8F]">Actions ouvertes</span>
            <CheckSquare className="h-4 w-4 text-[#B82F29]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#223A66]">{actionsOuvertes.length}</p>
          <div className="mt-1">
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
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs transition hover:border-[#223A66]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#5D6F8F]">Baromètre humeur</span>
            <Smile className="h-4 w-4 text-[#223A66]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#223A66]">
            {moyenneHumeur ? `${moyenneHumeur} / 5` : '— / 5'}
          </p>
          <p className="mt-1 text-xs text-[#5D6F8F]">{donnees.humeurs.length} retours équipe</p>
        </button>

        <button
          type="button"
          onClick={() => onNaviguer('equipe')}
          className="rounded-xl border border-[#D3D8E0] bg-white p-4 text-left shadow-xs transition hover:border-[#223A66]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#5D6F8F]">Équipe active</span>
            <Users className="h-4 w-4 text-[#223A66]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#223A66]">
            {donnees.collaborateurs.filter((c) => c.actif).length}
          </p>
          <p className="mt-1 text-xs text-[#5D6F8F]">
            {congesEnAttente.length} congé(s) en attente
          </p>
        </button>
      </div>

      {/* Synthèse préparation Point 15 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <StickyNote className="h-4 w-4 text-[#B82F29]" />
              Sujets prêts pour le prochain Point 15 ({notesActives.length})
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
                  className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-[#223A66]">{n.titre}</p>
                  {n.contenu && <p className="mt-0.5 line-clamp-1 text-[#5D6F8F]">{n.contenu}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
              <CheckSquare className="h-4 w-4 text-[#B82F29]" />
              Actions prioritaires / en retard ({actionsOuvertes.length})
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
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-2 text-xs"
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
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#223A66]/10 p-2.5 text-[#223A66]">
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
