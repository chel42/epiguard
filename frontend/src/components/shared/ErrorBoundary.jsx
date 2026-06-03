import { Component } from 'react'
import { AlertTriangle } from 'lucide-react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[40vh] flex flex-col items-center justify-center p-6 text-center">
          <AlertTriangle className="text-danger mb-3" size={40} />
          <h2 className="font-display font-bold text-lg">Erreur d&apos;affichage</h2>
          <p className="text-sm text-on-surface-variant mt-2">
            Rechargez la page ou contactez le support technique.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 btn-primary"
          >
            Recharger
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
