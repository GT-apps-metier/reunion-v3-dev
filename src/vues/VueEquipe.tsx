import { useState, type FormEvent } from 'react'
import { Check, Link2, Pencil, Plus, UserCheck, Users, UserX, X } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import {
  basculerActifCollaborateur,
  creerCollaborateur,
  majRattachementEquipe,
  modifierCollaborateur,
  rattacherCollaborateur365,
} from '../services/serviceReunions'
import type { Collaborateur } from '../types/reunions'

interface VueEquipeProps {
  siteId: string
  collaborateurs: Collaborateur[]
  peutEditer: boolean
  onRafraichir: () => Promise<void>
}

export function VueEquipe({ siteId, collaborateurs, peutEditer, onRafraichir }: VueEquipeProps) {
  const [onglet, setOnglet] = useState<'actifs' | 'equipes' | 'archives' | 'organigramme'>('actifs')
  const [chefSelectionneId, setChefSelectionneId] = useState<string>('')
  const [nom, setNom] = useState('')
  const [poste, setPoste] = useState('')
  const [email, setEmail] = useState('')
  const [managerId, setManagerId] = useState('')
  const [chefEquipeId, setChefEquipeId] = useState('')

  // Édition inline d'une fiche collaborateur (réservé peutEditer)
  const [editionId, setEditionId] = useState<string | null>(null)
  const [editNom, setEditNom] = useState('')
  const [editPoste, setEditPoste] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editManagerId, setEditManagerId] = useState('')
  const [editChefId, setEditChefId] = useState('')

  const ouvrirEdition = (c: Collaborateur) => {
    setEditionId(c.id)
    setEditNom(c.nom)
    setEditPoste(c.poste)
    setEditEmail(c.email ?? '')
    setEditManagerId(c.managerId ?? '')
    setEditChefId(c.chefEquipeId ?? '')
  }

  const sauvegarderEdition = async (id: string) => {
    if (!editNom.trim() || !editPoste.trim()) return
    await modifierCollaborateur(siteId, id, {
      nom: editNom.trim(),
      poste: editPoste.trim(),
      email: editEmail.trim() || undefined,
      managerId: editManagerId || null,
      chefEquipeId: editChefId || null,
    })
    toast.success('Fiche collaborateur mise à jour')
    setEditionId(null)
    await onRafraichir()
  }

  const actifs = collaborateurs.filter((c) => c.actif)
  const archives = collaborateurs.filter((c) => !c.actif)
  const listeAffichee = onglet === 'actifs' ? actifs : archives

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!nom.trim() || !poste.trim()) return
    await creerCollaborateur(siteId, {
      nom: nom.trim(),
      poste: poste.trim(),
      email: email.trim() || undefined,
      statutLicence365: email.trim() ? 'en_attente_365' : 'hors_365',
      managerId: managerId || null,
      chefEquipeId: chefEquipeId || null,
    })
    toast.success(
      email.trim()
        ? 'Collaborateur ajouté (en attente de synchro 365)'
        : 'Collaborateur ajouté (hors licence 365)',
    )
    setNom('')
    setPoste('')
    setEmail('')
    setManagerId('')
    setChefEquipeId('')
    await onRafraichir()
  }

  const gererRattachement365 = async (c: Collaborateur) => {
    const mail365 = window.prompt(
      `Adresse Microsoft 365 attribuée à ${c.nom} :`,
      c.email ?? `${c.nom.toLowerCase().replace(/\s+/g, '.')}@gt-logistics.fr`,
    )
    if (!mail365 || !mail365.trim()) return
    await rattacherCollaborateur365(siteId, c.id, {
      email: mail365.trim(),
      managerId: c.managerId ?? null,
      chefEquipeId: c.chefEquipeId ?? null,
    })
    toast.success(`${c.nom} rattaché à Microsoft 365 sans perte d'historique`)
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#223A66]">Équipe &amp; Hiérarchie (Hybride 365)</h1>
          <p className="text-xs text-[#5D6F8F]">
            Les collaborateurs sortis sont conservés en archive pour l&apos;historique (réunions,
            actions, congés) sans polluer les plannings actifs.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D3D8E0] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setOnglet('actifs')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              onglet === 'actifs' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
            }`}
          >
            Actifs ({actifs.length})
          </button>
          <button
            type="button"
            onClick={() => setOnglet('equipes')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              onglet === 'equipes' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
            }`}
          >
            Constituer équipes
          </button>
          <button
            type="button"
            onClick={() => setOnglet('organigramme')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              onglet === 'organigramme' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
            }`}
          >
            Organigramme
          </button>
          <button
            type="button"
            onClick={() => setOnglet('archives')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              onglet === 'archives' ? 'bg-[#223A66] text-white' : 'text-[#223A66]'
            }`}
          >
            Archives / Sortis ({archives.length})
          </button>
        </div>
      </div>

      {peutEditer && onglet === 'actifs' && (
        <form
          onSubmit={gererAjout}
          className="space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#223A66]">
                Nom &amp; Prénom *
              </label>
              <input
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Jean Dupont"
                className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#223A66]">
                Poste / Fonction *
              </label>
              <input
                required
                value={poste}
                onChange={(e) => setPoste(e.target.value)}
                placeholder="Ex. Cariste, Chef d'équipe..."
                className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#223A66]">
                Email pro 365 (optionnel)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@gt-logistics.fr"
                className="w-full rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#5D6F8F]">
                Responsable N+1 (valideur congés)
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66]"
              >
                <option value="">Aucun (haut de hiérarchie)</option>
                {actifs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.poste})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#5D6F8F]">
                Chef d&apos;équipe (uniquement si différent du N+1)
              </label>
              <select
                value={chefEquipeId}
                onChange={(e) => setChefEquipeId(e.target.value)}
                className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66]"
              >
                <option value="">Identique au Responsable N+1</option>
                {actifs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.poste})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8D001A]"
            >
              <Plus className="h-4 w-4" />
              Intégrer le collaborateur
            </button>
          </div>
        </form>
      )}

      {/* Vue Constitution des équipes (Chef d'équipe -> membres en 1 clic) */}
      {onglet === 'equipes' ? (
        <div className="space-y-4">
          {peutEditer && (
            <div className="space-y-3 rounded-2xl border border-[#223A66]/30 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#223A66]">
                  <Users className="h-4 w-4 text-[#B82F29]" />
                  <span>Affecter des collaborateurs à un Chef d&apos;équipe</span>
                </div>
                <select
                  value={chefSelectionneId}
                  onChange={(e) => setChefSelectionneId(e.target.value)}
                  className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-3 py-1.5 text-xs font-semibold text-[#223A66]"
                >
                  <option value="">Choisir un Chef d&apos;équipe / Manager...</option>
                  {actifs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom} — {c.poste}
                    </option>
                  ))}
                </select>
              </div>

              {chefSelectionneId ? (
                <div className="space-y-2">
                  <p className="text-xs text-[#5D6F8F]">
                    Cliquez sur les collaborateurs pour les ajouter ou les retirer de l&apos;équipe de{' '}
                    <strong>{actifs.find((c) => c.id === chefSelectionneId)?.nom}</strong> (enregistré en base) :
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {actifs
                      .filter((c) => c.id !== chefSelectionneId)
                      .map((c) => {
                        const dansEquipe = c.chefEquipeId === chefSelectionneId
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={async () => {
                              await majRattachementEquipe(
                                siteId,
                                c.id,
                                dansEquipe ? null : chefSelectionneId,
                              )
                              toast.success(
                                dansEquipe
                                  ? `${c.nom} retiré de l'équipe`
                                  : `${c.nom} affecté à l'équipe`,
                              )
                              await onRafraichir()
                            }}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                              dansEquipe
                                ? 'bg-[#223A66] text-white shadow-xs'
                                : 'border border-[#D3D8E0] bg-[#F2F4F7] text-[#223A66] hover:border-[#223A66]'
                            }`}
                          >
                            {dansEquipe ? '✓ ' : '+ '}
                            {c.nom}
                          </button>
                        )
                      })}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#5D6F8F]">
                  Sélectionnez un Chef d&apos;équipe ci-dessus pour composer son équipe (elle apparaîtra
                  automatiquement dans le sélecteur d&apos;émargement des Réunions &amp; CR).
                </p>
              )}
            </div>
          )}

          {/* Aperçu des équipes constituées */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {actifs
              .filter((chef) => actifs.some((m) => m.chefEquipeId === chef.id))
              .map((chef) => {
                const membres = actifs.filter((m) => m.chefEquipeId === chef.id)
                return (
                  <div
                    key={chef.id}
                    className="rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-[#223A66]">Équipe de {chef.nom}</p>
                        <p className="text-[11px] text-[#5D6F8F]">{chef.poste}</p>
                      </div>
                      <span className="rounded-full bg-[#223A66]/10 px-2.5 py-0.5 text-xs font-bold text-[#223A66]">
                        {membres.length} membre{membres.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {membres.map((m) => (
                        <span
                          key={m.id}
                          className="rounded-full bg-[#F2F4F7] px-2.5 py-1 text-[11px] font-semibold text-[#223A66]"
                        >
                          {m.nom}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      ) : onglet === 'organigramme' ? (
        <div className="space-y-4 rounded-2xl border border-[#D3D8E0] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#223A66]">
                Organigramme hiérarchique du site (prêt pour Microsoft 365)
              </h2>
              <p className="text-xs text-[#5D6F8F]">
                Construit depuis les liens Manager N+1 / Chef d&apos;équipe — sera mis à jour
                automatiquement via Microsoft Graph dès validation DSI.
              </p>
            </div>
            <BadgeAlerte niveau="info" libelle={`${actifs.length} collaborateurs actifs`} compact />
          </div>

          <div className="space-y-3">
            {actifs
              .filter((c) => !c.managerId || !actifs.some((x) => x.id === c.managerId))
              .map((racine) => {
                const n1 = actifs.filter((c) => c.managerId === racine.id)
                return (
                  <div
                    key={racine.id}
                    className="rounded-xl border border-[#223A66]/30 bg-[#F2F4F7] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#223A66]">{racine.nom}</p>
                        <p className="text-xs text-[#5D6F8F]">{racine.poste}</p>
                      </div>
                      <BadgeAlerte niveau="info" libelle="Responsable / N+1" compact />
                    </div>

                    {n1.length > 0 && (
                      <div className="mt-3 ml-4 space-y-2 border-l-2 border-[#223A66]/30 pl-4">
                        {n1.map((sub) => {
                          const n2 = actifs.filter(
                            (c) => c.managerId === sub.id || c.chefEquipeId === sub.id,
                          )
                          return (
                            <div
                              key={sub.id}
                              className="rounded-lg border border-[#D3D8E0] bg-white p-3"
                            >
                              <p className="text-xs font-bold text-[#223A66]">{sub.nom}</p>
                              <p className="text-[11px] text-[#5D6F8F]">{sub.poste}</p>
                              {n2.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {n2.map((op) => (
                                    <span
                                      key={op.id}
                                      className="rounded-full border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#223A66]"
                                    >
                                      {op.nom} · {op.poste}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {listeAffichee.map((c) => {
          const manager = collaborateurs.find((x) => x.id === c.managerId)
          const chef = collaborateurs.find((x) => x.id === c.chefEquipeId)
          const enEdition = editionId === c.id

          if (enEdition && peutEditer) {
            return (
              <div
                key={c.id}
                className="space-y-2.5 rounded-xl border-2 border-[#223A66] bg-white p-4 shadow-sm"
              >
                <p className="text-xs font-bold text-[#223A66]">Modifier la fiche</p>
                <input
                  value={editNom}
                  onChange={(e) => setEditNom(e.target.value)}
                  placeholder="Nom Prénom"
                  className="w-full rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs font-semibold text-[#223A66]"
                />
                <input
                  value={editPoste}
                  onChange={(e) => setEditPoste(e.target.value)}
                  placeholder="Poste"
                  className="w-full rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs text-[#223A66]"
                />
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Email pro"
                  className="w-full rounded-lg border border-[#D3D8E0] px-2.5 py-1.5 text-xs text-[#223A66]"
                />
                <select
                  value={editManagerId}
                  onChange={(e) => setEditManagerId(e.target.value)}
                  className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2 py-1.5 text-xs text-[#223A66]"
                >
                  <option value="">Responsable N+1 : Aucun</option>
                  {actifs
                    .filter((x) => x.id !== c.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        N+1 : {x.nom}
                      </option>
                    ))}
                </select>
                <select
                  value={editChefId}
                  onChange={(e) => setEditChefId(e.target.value)}
                  className="w-full rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2 py-1.5 text-xs text-[#223A66]"
                >
                  <option value="">Équipe : Identique au N+1</option>
                  {actifs
                    .filter((x) => x.id !== c.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        Équipe : {x.nom}
                      </option>
                    ))}
                </select>
                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditionId(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D3D8E0] px-2.5 py-1 text-xs font-semibold text-[#5D6F8F]"
                  >
                    <X className="h-3.5 w-3.5" /> Annuler
                  </button>
                  <button
                    type="button"
                    onClick={() => void sauvegarderEdition(c.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" /> Enregistrer
                  </button>
                </div>
              </div>
            )
          }

          return (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#223A66]">{c.nom}</p>
                    <p className="text-xs text-[#5D6F8F]">{c.poste}</p>
                    {c.email && <p className="text-[11px] text-[#5D6F8F]">{c.email}</p>}
                  </div>
                  {peutEditer && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => ouvrirEdition(c)}
                        title="Modifier la fiche"
                        className="rounded-lg border border-[#D3D8E0] p-1.5 text-[#5D6F8F] hover:text-[#223A66]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await basculerActifCollaborateur(siteId, c.id, !c.actif)
                          await onRafraichir()
                        }}
                        title={c.actif ? 'Désactiver' : 'Réactiver'}
                        className="rounded-lg border border-[#D3D8E0] p-1.5 text-[#5D6F8F] hover:text-[#B82F29]"
                      >
                        {c.actif ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BadgeAlerte
                    niveau={
                      c.statutLicence365 === 'synchronise_365'
                        ? 'conforme'
                        : c.statutLicence365 === 'en_attente_365'
                          ? 'info'
                          : 'attention'
                    }
                    libelle={
                      c.statutLicence365 === 'synchronise_365'
                        ? 'Synchronisé 365'
                        : c.statutLicence365 === 'en_attente_365'
                          ? 'En attente 365'
                          : 'Hors licence 365'
                    }
                    compact
                  />
                </div>

                {(manager || chef) && (
                  <p className="mt-2 text-[11px] text-[#5D6F8F]">
                    {manager && (!chef || chef.id === manager.id) ? (
                      <span>
                        Responsable : <strong>{manager.nom}</strong>
                      </span>
                    ) : (
                      <>
                        {manager && (
                          <span>
                            N+1 : <strong>{manager.nom}</strong>
                          </span>
                        )}
                        {manager && chef && ' · '}
                        {chef && (
                          <span>
                            Équipe : <strong>{chef.nom}</strong>
                          </span>
                        )}
                      </>
                    )}
                  </p>
                )}
              </div>

              {peutEditer && c.statutLicence365 !== 'synchronise_365' && (
                <button
                  type="button"
                  onClick={() => gererRattachement365(c)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#223A66]/30 bg-[#223A66]/5 px-3 py-1.5 text-xs font-semibold text-[#223A66] hover:bg-[#223A66] hover:text-white"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Rattacher un compte 365
                </button>
              )}
            </div>
          )
        })}
        </div>
      )}
    </div>
  )
}
