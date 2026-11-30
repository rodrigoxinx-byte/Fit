import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('FitAI ErrorBoundary caught error:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111215] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-white">Algo correu mal</h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Não foi possível concluir esta operação. Podes recarregar a página para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors"
            >
              Recarregar aplicação
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
