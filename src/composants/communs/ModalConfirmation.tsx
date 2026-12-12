import { useEffect } from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface ModalConfirmationProps {
  ouvert: boolean
  titre: string
  message: string
  libelleConfirmer?: string
  variante?: 'danger' | 'primaire'
  onConfirmer: () => void | Promise<void>
  onAnnuler: () => void
}

/**
 * Boîte de dialogue de confirmation unifiée aux couleurs de la DA GT Logistics.
 */
export function ModalConfirmation({
  ouvert,
  titre,
  message,
  libelleConfirmer = 'Confirmer',
  variante = 'danger',
  onConfirmer,
  onAnnuler,
}: ModalConfirmationProps) {
  useEffect(() => {
    if (!ouvert) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onAnnuler()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ouvert, onAnnuler])

  if (!ouvert) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onAnnuler}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#223A66] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            <h3 className="text-sm font-bold">{titre}</h3>
          </div>
          <button
            type="button"
            onClick={onAnnuler}
            aria-label="Fermer"
            className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <p className="text-sm leading-relaxed text-[#223A66]">{message}</p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onAnnuler}
              className="rounded-xl border border-[#D3D8E0] bg-[#F2F4F7] px-4 py-2 text-xs font-semibold text-[#223A66] hover:bg-[#D3D8E0]/60"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => void onConfirmer()}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition ${
                variante === 'danger'
                  ? 'bg-[#B82F29] hover:bg-[#8D001A]'
                  : 'bg-[#223A66] hover:bg-[#1a2d50]'
              }`}
            >
              {libelleConfirmer}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
