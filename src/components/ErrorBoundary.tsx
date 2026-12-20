import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F9F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE5DF] rounded-xl p-8">
            <h1 className="font-display text-2xl font-bold text-[#11221A]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#455950] leading-relaxed">
              An error occurred while communicating with the portal service. Please reload the page
              and verify your permissions.
            </p>
            <p className="mt-4 p-3 rounded-lg bg-[#EFF4F0] text-xs font-mono text-[#11221A] break-all">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
            >
              Reload Portal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
