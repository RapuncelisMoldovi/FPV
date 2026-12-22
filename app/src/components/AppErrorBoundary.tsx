import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  failed: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("Application render failed", error, errorInfo);
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="workspace-loading" role="alert">
          <h1>Не удалось открыть рабочий стол</h1>
          <p>Во время отображения произошла ошибка. Сохранённая сборка остаётся в браузере.</p>
          <Button className="secondary-action" onClick={() => window.location.reload()}>Перезагрузить страницу</Button>
        </main>
      );
    }
    return this.props.children;
  }
}
