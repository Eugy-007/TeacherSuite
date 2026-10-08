import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-full flex flex-col items-center justify-center p-8 text-center animate-fade-in bg-white dark:bg-[#0a0c16]">
          <div className="p-6 rounded-full mb-6 bg-red-100 dark:bg-red-500/10">
            <AlertTriangle size={48} className="text-red-500" />
          </div>
          <h2 className="text-2xl font-black tracking-tight mb-2 text-slate-900 dark:text-white">Something went wrong</h2>
          <p className="max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400 mb-4">
            We encountered an unexpected error while loading this section. Our team has been notified.
          </p>
          {this.state.error && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono max-w-md text-left overflow-auto max-h-32 select-text">
              {this.state.error.toString()}
            </div>
          )}
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-500 text-white rounded-xl font-bold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
          >
            <RefreshCw size={18} /> Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
