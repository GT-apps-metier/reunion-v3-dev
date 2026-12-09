import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react'

export type NiveauAlerte = 'critique' | 'attention' | 'conforme' | 'info'

interface BadgeAlerteProps {
  niveau: NiveauAlerte
  libelle: string
  compact?: boolean
}

const STYLES_NIVEAU: Record<NiveauAlerte, string> = {
  critique: 'bg-[#B82F29]/10 text-[#B82F29] border-[#B82F29]/30',
  attention: 'bg-amber-50 text-amber-800 border-amber-300',
  conforme: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  info: 'bg-[#223A66]/10 text-[#223A66] border-[#223A66]/20',
}

/**
 * Badge d'alerte unifié GT Logistics (identique au socle VGP).
 */
export function BadgeAlerte({ niveau, libelle, compact = false }: BadgeAlerteProps) {
  const Icone =
    niveau === 'critique' ? AlertTriangle : niveau === 'attention' ? Clock : CheckCircle2

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${STYLES_NIVEAU[niveau]}`}
    >
      <Icone className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{libelle}</span>
    </span>
  )
}
