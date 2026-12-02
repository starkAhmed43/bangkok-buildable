import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Test hook, only with ?test&crash in the URL. */
const CRASH = /[?&]crash\b/.test(location.search) && /[?&]test\b/.test(location.search);

function Crash(): ReactNode {
  throw new Error('Test crash');
}

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return CRASH ? <Crash /> : this.props.children;
    return (
      <div className="crash" role="alert">
        <p>Something went wrong. Reload the page to try again.</p>
        <button type="button" className="primary" onClick={() => location.reload()}>
          Reload
        </button>
        <details>
          <summary>Details</summary>
          <pre>{error.message}</pre>
        </details>
      </div>
    );
  }
}
