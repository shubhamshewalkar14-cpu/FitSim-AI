import { Component, type ReactNode } from 'react';

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="p-8" role="alert">
      <h1>Something went wrong</h1>
      <p>Your saved data has not been cleared. Reload to try again.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload application</button>
    </main>;
  }
}
