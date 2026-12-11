import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  Smile,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { telechargerCsvExcel } from '../../services/serviceExportCsv'
import type { DonneesSiteReunions } from '../../services/serviceReunions'
import type { Site } from '../../types/reunions'

interface ModalRapportDirectionProps {
  ouvert: boolean
  onFermer: () => void
  site: Site
  donnees: DonneesSiteReunions
  aujourdHui: string
}

/**
 * Rapport exécutif CODIR / Direction visuel, imprimable en PDF et exportable en Excel (CSV).
 */
export function ModalRapportDirection({
  ouvert,
  onFermer,
  site,
  donnees,
  aujourdHui,
}: ModalRapportDirectionProps) {
  if (!ouvert) return null

  const actifs = donnees.collaborateurs.filter((c) => c.actif)
  const absentsJour = donnees.conges.filter(
    (c) => c.statut === 'approved' && c.dateDebut <= aujourdHui && c.dateFin >= aujourdHui,
  )
  const tauxAbs = actifs.length > 0 ? Math.round((absentsJour.length / actifs.length) * 100) : 0
  const congesAttente = donnees.conges.filter((c) => c.statut === 'pending').length

  const actionsOuvertes = donnees.actions.filter(
    (a) => a.statut === 'pending' || a.statut === 'in_progress',
  )
  const actionsTerminees = donnees.actions.filter((a) => a.statut === 'completed').length
  const actionsRetard = actionsOuvertes.filter((a) => a.echeance && a.echeance < aujourdHui)
  const tauxCloture =
    donnees.actions.length > 0 ? Math.round((actionsTerminees / donnees.actions.length) * 100) : 100

  const humeursRecentes = donnees.humeurs.slice(0, 20)
  const moyenneHumeur =
    humeursRecentes.length > 0
      ? Number(
          (
            humeursRecentes.reduce((acc, h) => acc + h.score, 0) / humeursRecentes.length
          ).toFixed(1),
        )
      : null

  const moisCourant = aujourdHui.slice(0, 7)
  const reunionsMois = donnees.reunions.filter((r) => r.date.startsWith(moisCourant)).length

  const exporterCsv = () => {
    telechargerCsvExcel(
      `rapport-direction-${site.code.toLowerCase()}-${aujourdHui}.csv`,
      ['Indicateur Pilotage GT', 'Valeur'],
      [
        ['Site', `${site.nom} (${site.filiale})`],
        ['Date du rapport', aujourdHui],
        ['Effectif actif', actifs.length],
        ['Absents du jour', `${absentsJour.length} (${tauxAbs}%)`],
        ['Congés en attente N+1', congesAttente],
        ['Actions ouvertes', actionsOuvertes.length],
        ['Actions en retard', actionsRetard.length],
        ['Taux de clôture actions', `${tauxCloture}%`],
        ['Baromètre humeur (20 derniers)', moyenneHumeur !== null ? `${moyenneHumeur} / 5` : 'N/A'],
        ['Réunions tenues ce mois', reunionsMois],
      ],
    )
    toast.success('Rapport Direction (CSV Excel) téléchargé')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onFermer}
    >
      <div
        className="gt-zone-impression max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D3D8E0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête exécutif GT Logistics */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#223A66] to-[#172847] px-6 py-5 text-white">
          <div>
            <span className="inline-block rounded-full bg-[#B82F29] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              Rapport Direction · CODIR
            </span>
            <h2 className="mt-1.5 text-xl font-bold">{site.nom}</h2>
            <p className="text-xs text-white/75">
              {site.filiale} · Synthèse arrêtée au {aujourdHui.split('-').reverse().join('/')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exporterCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              Excel (CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B82F29] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#8D001A]"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimer / PDF
            </button>
            <button
              type="button"
              onClick={onFermer}
              aria-label="Fermer"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* 4 Cartes KPI Exécutives */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5D6F8F]">
                <span>Effectif présent</span>
                <Users className="h-4 w-4 text-[#223A66]" />
              </div>
              <p className="mt-1 text-2xl font-extrabold text-[#223A66]">
                {actifs.length - absentsJour.length}
                <span className="text-xs font-medium text-[#5D6F8F]"> / {actifs.length}</span>
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#5D6F8F]">
                Absentéisme jour : {tauxAbs}%
              </p>
            </div>

            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5D6F8F]">
                <span>Clôture actions</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">{tauxCloture}%</p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#D3D8E0]">
                <div className="h-full bg-emerald-600" style={{ width: `${tauxCloture}%` }} />
              </div>
            </div>

            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5D6F8F]">
                <span>Actions en retard</span>
                <AlertTriangle
                  className={`h-4 w-4 ${actionsRetard.length > 0 ? 'text-[#B82F29]' : 'text-emerald-600'}`}
                />
              </div>
              <p
                className={`mt-1 text-2xl font-extrabold ${
                  actionsRetard.length > 0 ? 'text-[#B82F29]' : 'text-emerald-700'
                }`}
              >
                {actionsRetard.length}
              </p>
              <p className="mt-0.5 text-[11px] text-[#5D6F8F]">
                sur {actionsOuvertes.length} ouverte(s)
              </p>
            </div>

            <div className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7]/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5D6F8F]">
                <span>Climat équipe</span>
                <Smile className="h-4 w-4 text-[#223A66]" />
              </div>
              <p className="mt-1 text-2xl font-extrabold text-[#223A66]">
                {moyenneHumeur ?? '—'}
                <span className="text-xs font-medium text-[#5D6F8F]"> / 5</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#5D6F8F]">
                {reunionsMois} réunion(s) ce mois
              </p>
            </div>
          </div>

          {/* Points d'attention prioritaires */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#D3D8E0] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#B82F29]">
                Top actions en retard ({actionsRetard.length})
              </h3>
              {actionsRetard.length === 0 ? (
                <p className="mt-2 text-xs text-emerald-700 font-semibold">
                  Aucune action en retard — plan d&apos;actions sous contrôle.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {actionsRetard.slice(0, 5).map((a) => {
                    const resp = donnees.collaborateurs.find((c) => c.id === a.responsableId)?.nom
                    return (
                      <li
                        key={a.id}
                        className="rounded-lg border border-[#B82F29]/20 bg-[#B82F29]/5 px-3 py-2 text-xs"
                      >
                        <p className="font-semibold text-[#223A66]">{a.description}</p>
                        <p className="text-[11px] text-[#5D6F8F]">
                          {resp ?? 'Non assigné'} · Échéance : {a.echeance}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#D3D8E0] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#223A66]">
                Synthèse RH &amp; Rituels
              </h3>
              <dl className="mt-2 space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#F2F4F7] pb-1.5">
                  <dt className="text-[#5D6F8F]">Congés en attente validation N+1</dt>
                  <dd className="font-bold text-[#223A66]">{congesAttente}</dd>
                </div>
                <div className="flex justify-between border-b border-[#F2F4F7] pb-1.5">
                  <dt className="text-[#5D6F8F]">Notes pré-réunion en attente</dt>
                  <dd className="font-bold text-[#223A66]">
                    {donnees.notes.filter((n) => !n.archivee).length}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#F2F4F7] pb-1.5">
                  <dt className="text-[#5D6F8F]">Besoins terrain en attente</dt>
                  <dd className="font-bold text-[#223A66]">
                    {donnees.consommables.filter((c) => c.statut === 'pending').length}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5D6F8F]">Total réunions archivées</dt>
                  <dd className="font-bold text-[#223A66]">{donnees.reunions.length}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
