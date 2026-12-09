import { useState, type FormEvent } from 'react'
import { CalendarClock, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { creerPermanence } from '../services/serviceReunions'
import type { Collaborateur, PermanenceHebdo } from '../types/reunions'

interface VuePlanningProps {
  siteId: string
  permanences: PermanenceHebdo[]
  collaborateurs: Collaborateur[]
  peutEditer: boolean
  onRafraichir: () => Promise<void>
}

export function VuePlanning({
  siteId,
  permanences,
  collaborateurs,
  peutEditer,
  onRafraichir,
}: VuePlanningProps) {
  const [semaineDebut, setSemaineDebut] = useState('')
  const [responsableId, setResponsableId] = useState('')
  const [notes, setNotes] = useState('')

  const gererAjout = async (e: FormEvent) => {
    e.preventDefault()
    if (!semaineDebut) return
    await creerPermanence(siteId, {
      semaineDebut,
      responsableId: responsableId || null,
      notes: notes.trim(),
    })
    toast.success('Permanence planifiée')
    setNotes('')
    await onRafraichir()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#223A66]">Planning &amp; Permanences</h1>
        <p className="text-xs text-[#5D6F8F]">
          Désignation du responsable d&apos;animation et de permanence par semaine
        </p>
      </div>

      {peutEditer && (
        <form
          onSubmit={gererAjout}
          className="grid grid-cols-1 gap-2 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs md:grid-cols-12"
        >
          <input
            type="date"
            required
            value={semaineDebut}
            onChange={(e) => setSemaineDebut(e.target.value)}
            className="rounded-lg border border-[#D3D8E0] px-2.5 py-2 text-sm text-[#223A66] md:col-span-3"
          />
          <select
            value={responsableId}
            onChange={(e) => setResponsableId(e.target.value)}
            className="rounded-lg border border-[#D3D8E0] bg-[#F2F4F7] px-2.5 py-2 text-sm text-[#223A66] md:col-span-4"
          >
            <option value="">Responsable de semaine...</option>
            {collaborateurs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Consignes / notes..."
            className="rounded-lg border border-[#D3D8E0] px-3 py-2 text-sm text-[#223A66] md:col-span-3"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B82F29] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8D001A] md:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Planifier
          </button>
        </form>
      )}

      <div className="space-y-2">
        {permanences.map((p) => {
          const resp = collaborateurs.find((c) => c.id === p.responsableId)
          return (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <CalendarClock className="h-5 w-5 text-[#223A66]" />
                <div>
                  <p className="text-sm font-bold text-[#223A66]">
                    Semaine du {p.semaineDebut} — {resp?.nom ?? 'Non assigné'}
                  </p>
                  {p.notes && <p className="text-xs text-[#5D6F8F]">{p.notes}</p>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
