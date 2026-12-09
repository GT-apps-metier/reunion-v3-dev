import { useState, type FormEvent } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { BadgeAlerte } from '../composants/communs/BadgeAlerte'
import { creerConge, majStatutConge } from '../services/serviceReunions'
import type { Collaborateur, DemandeConge, TypeConge } from '../types/reunions'

interface VueCongesProps {
  siteId: string
  conges: DemandeConge[]
  collaborateurs: Collaborateur[]
  peutValider: boolean
  onRafraichir: () => Promise<void>
}

export function VueConges({
  siteId,
  conges,
  collaborateurs,
  peutValider,
  onRafraichir,
}: VueCongesProps) {
  const [collaborateurId, setCollaborateurId] = useState('')
  const [type, setType] = useState<TypeConge>('conges_payes')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [motif, setMotif] = useState('')

  const gererDemande = async (e: FormEvent) => {
    e.preventDefault()
    if (!collaborateurId || !dateDebut || !dateFin) return
    await creerConge(siteId, {
      collaborateurId,
      type,
      dateDebut,
      dateFin,
      demiJournee: false,
      dureeJours: 1,
      motif: motif.trim(),
    })
    toast.success('Demande de congé enregistrée')
    setMotif('')
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">Congés &amp; Absences</h1>
        <p className="text-xs text-[#5D6F8F]">
          Visibilité des absences pour l&apos;organisation des équipes et validation manager
        </p>
      </div>

      <form
        onSubmit={gererDemande}
        className="grid grid-cols-1 gap-2 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs md:grid-cols-12"
      >
        <select
          required
          value={collaborateurId}
          onChange={(e) => setCollaborateurId(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-3"
        >
          <option value="">Collaborateur...</option>
          {collaborateurs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as TypeConge)}
          className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
        >
          <option value="conges_payes">Congés payés</option>
          <option value="rtt">RTT</option>
          <option value="formation">Formation</option>
          <option value="maladie">Maladie</option>
          <option value="autre">Autre</option>
        </select>
        <input
          type="date"
          required
          value={dateDebut}
          onChange={(e) => setDateDebut(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <input
          type="date"
          required
          value={dateFin}
          onChange={(e) => setDateFin(e.target.value)}
          className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <input
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="Motif..."
          className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-1"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <div className="space-y-2">
        {conges.map((c) => {
          const collab = collaborateurs.find((x) => x.id === c.collaborateurId)
          return (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div>
                <p className="text-sm font-bold text-[#223A66]">
                  {collab?.nom ?? 'Collaborateur'} · <span className="font-normal">{c.type}</span>
                </p>
                <p className="text-xs text-[#5D6F8F]">
                  Du {c.dateDebut} au {c.dateFin} {c.motif ? `· ${c.motif}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <BadgeAlerte
                  niveau={
                    c.statut === 'approved'
                      ? 'conforme'
                      : c.statut === 'rejected'
                        ? 'critique'
                        : 'attention'
                  }
                  libelle={
                    c.statut === 'approved'
                      ? 'Validé'
                      : c.statut === 'rejected'
                        ? 'Refusé'
                        : 'En attente'
                  }
                  compact
                />
                {peutValider && c.statut === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await majStatutConge(siteId, c.id, 'approved')
                        toast.success('Congé validé')
                        await onRafraichir()
                      }}
                      className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await majStatutConge(siteId, c.id, 'rejected')
                        toast.info('Congé refusé')
                        await onRafraichir()
                      }}
                      className="rounded-lg bg-[#B82F29] p-1.5 text-white hover:bg-[#8D001A]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
