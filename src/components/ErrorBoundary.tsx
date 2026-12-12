import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred in Franklin Studio.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Franklin Studio ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedDisplay = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed && parsed.error) {
          parsedDisplay = `${parsed.error}${
            parsed.operationType ? ` (${parsed.operationType} on ${parsed.path || 'unknown'})` : ''
          }`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-[#06070B] text-[#F3F5FA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#131622] border border-[#2A314A] p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#EF4444]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold">Studio Workspace Interrupted</h2>
            </div>
            <p className="text-sm text-[#A0AAC2] leading-relaxed break-words">{parsedDisplay}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl studio-accent-gradient text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
