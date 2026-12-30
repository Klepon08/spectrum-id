import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  resetKey?: string | number;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan saat merender tampilan.',
    };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (import.meta.env.DEV) {
      // Surface render crashes immediately during local development without leaking in prod.
      console.error('[ErrorBoundary]', error, errorInfo.componentStack);
    }
  }

  override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title =
      this.props.fallbackTitle ?? 'Komponen mengalami kendala render';
    const description =
      this.props.fallbackDescription ??
      'Muat ulang bagian ini untuk melanjutkan tanpa kehilangan data sesi.';

    return (
      <div
        role="alert"
        className="surface-card flex flex-col items-start justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cat-aviation-border bg-cat-aviation-soft text-status-danger-ink"
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-ink">{title}</p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {description}
            </p>
            {import.meta.env.DEV && this.state.errorMessage && (
              <p className="rf-num mt-1 break-all rounded-lg bg-surface-subtle px-2.5 py-1.5 text-[11px] text-status-danger-ink">
                {this.state.errorMessage}
              </p>
            )}
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={this.handleReset}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Muat Ulang</span>
        </Button>
      </div>
    );
  }
}
