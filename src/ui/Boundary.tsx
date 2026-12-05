import { Component, type ComponentChildren } from 'preact';

/**
 * Error boundary. One broken widget must never blank the whole New Tab:
 * it disappears (and logs) while everything else keeps working.
 */
export class Boundary extends Component<{ name: string; children: ComponentChildren; fallback?: ComponentChildren }, { failed: boolean }> {
  state = { failed: false };
  componentDidCatch(err: unknown) {
    console.error(`[${this.props.name}] crashed and was hidden`, err);
    this.setState({ failed: true });
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
