import { Component, type ReactNode } from 'react';
import { Wrench } from 'lucide-react';

interface Props { children: ReactNode; label?: string; onReset?: () => void }

/** Catches render errors so one broken screen never blanks the whole app. Notes stay safe in IndexedDB. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error('Screen crashed', err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-xs px-4 text-center">
        <Wrench size={40} strokeWidth={1.5} className="mx-auto text-muted" aria-hidden />
        <p className="mt-3 text-lg">{this.props.label ?? 'This screen hit a problem.'}</p>
        <p className="mt-1 text-sm text-muted">Your notes are safe on this device.</p>
        <button className="mt-4 rounded-xl bg-accent px-4 py-2 text-onaccent"
          onClick={() => { this.setState({ failed: false }); this.props.onReset?.(); }}>Try again</button>
      </div>
    );
  }
}
