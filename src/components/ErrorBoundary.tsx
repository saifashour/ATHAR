import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[ATHAR ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-obsidian text-inkLight flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-red-500/30 rounded-3xl p-6 space-y-4 text-center shadow-card">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center text-xl font-extrabold">
              !
            </div>
            <h2 className="text-lg font-extrabold text-inkLight">حدث خطأ غير متوقع / Unexpected Error</h2>
            <p className="text-xs text-inkMuted break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 rounded-2xl bg-emeraldBrand text-obsidian font-extrabold text-xs hover:bg-emerald-400 transition-all"
            >
              إعادة المحاولة / Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
