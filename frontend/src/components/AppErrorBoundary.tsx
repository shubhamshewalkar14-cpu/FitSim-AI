import { Component, type ReactNode } from 'react';

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12 text-ink" role="alert">
      <section className="w-full max-w-lg rounded-2xl border border-line bg-panel p-7 sm:p-10">
        <p className="eyebrow mb-4">FitSim AI · Recovery</p>
        <h1 className="page-heading">Something went wrong</h1>
        <p className="page-intro">Your saved data has not been cleared. Reload to try again.</p>
        <button type="button" className="mt-6 min-h-11 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-zinc-950" onClick={() => window.location.reload()}>Reload application</button>
      </section>
    </main>;
  }
}
