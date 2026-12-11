import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  aUneErreur: boolean
  message: string
}

/**
 * Empêche une erreur isolée dans une vue de faire planter toute l'application.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { aUneErreur: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { aUneErreur: true, message: error.message || 'Erreur inattendue' }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary GT Réunions:', error, info.componentStack)
  }

  render() {
    if (this.state.aUneErreur) {
      const estNouvelleVersion =
        this.state.message.includes('dynamically imported module') ||
        this.state.message.includes('module script')
      return (
        <div className="mx-auto my-8 max-w-lg rounded-2xl border border-[#B82F29]/30 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#B82F29]/10 text-[#B82F29]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-[#223A66]">
            {estNouvelleVersion
              ? 'Nouvelle version disponible'
              : 'Un incident est survenu sur cette vue'}
          </h2>
          <p className="mt-1 text-xs text-[#5D6F8F]">
            {estNouvelleVersion
              ? 'Une mise à jour vient d’être déployée sur le serveur. Rechargez pour en profiter.'
              : this.state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              if (estNouvelleVersion) window.location.reload()
              else this.setState({ aUneErreur: false, message: '' })
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#223A66] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a2d50]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {estNouvelleVersion ? 'Recharger la nouvelle version' : 'Réessayer'}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
