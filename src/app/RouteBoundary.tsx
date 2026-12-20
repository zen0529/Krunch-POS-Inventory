import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
export class RouteBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <main className="space-y-4 p-6">
        <h1 className="text-2xl font-bold">Unable to open this page</h1>
        <p role="alert">
          Check your connection and reload. You can also choose another page
          from navigation.
        </p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
