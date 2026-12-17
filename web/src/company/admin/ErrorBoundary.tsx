import { Component, type ReactNode } from "react";
import { ErrorBox } from "../ui";

// Un errore di render in una pagina admin mostra un messaggio invece della pagina bianca.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <ErrorBox message="Qualcosa è andato storto." onRetry={() => this.setState({ failed: false })} />;
  }
}
