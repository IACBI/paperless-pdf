import { Component, type ReactNode } from 'react';
import Button from './Button';

/**
 * Catches a tool that fails to load or crashes. The usual cause is a new release:
 * the old page asks for a script that no longer exists, and a reload fixes it.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-xl py-12 text-center">
        <h1 className="text-2xl font-bold tracking-tight">This page did not load</h1>
        <p className="mt-2 mb-6 text-muted">
          The app may have been updated since you opened it, or the connection dropped.
        </p>
        <Button onClick={() => window.location.reload()}>Reload the app</Button>
      </div>
    );
  }
}
