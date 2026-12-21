import { Component, type ReactNode } from 'react';
import { EmptyState } from './ui/Card';

/** Segura erros de uma página (ex.: arquivo antigo após um deploy) sem derrubar a navegação. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="card" role="alert">
        <EmptyState
          icon="robot"
          title="Esta tela não abriu"
          subtitle="Pode haver uma versão nova do app. Recarregue para continuar; seus dados estão salvos."
          action={<button type="button" className="btn-primary" onClick={() => window.location.reload()}>Recarregar</button>}
        />
      </div>
    );
  }
}
