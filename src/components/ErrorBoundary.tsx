import React from 'react';

interface ErrorBoundaryProps {
  onRecover: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-[#D9A962]/25 bg-[#171411] p-8 text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-[#EFE6D5]">
            Table Display Interrupted
          </h2>
          <p className="text-sm text-[#A89B87]">
            Something interrupted the match view. Return to the start screen to continue.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onRecover();
            }}
            className="px-5 py-2.5 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm"
          >
            Back to Start
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
