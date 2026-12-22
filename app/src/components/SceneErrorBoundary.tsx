import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";

interface SceneErrorBoundaryProps {
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  failed: boolean;
}

export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { failed: false };
  private heading = { current: null as HTMLHeadingElement | null };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("3D scene failed", error, errorInfo);
    requestAnimationFrame(() => this.heading.current?.focus());
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="scene-failure" role="alert">
        <div>
          <h2 ref={(element) => { this.heading.current = element; }} tabIndex={-1}>3D-сцена недоступна</h2>
          <p>Для объёмного рабочего стола нужен WebGL. Панели деталей, проводов, жгутов и запуска остаются доступны; установку и операции можно выполнять из карточки детали.</p>
          <Button className="secondary-action" onClick={() => this.setState({ failed: false })}>Повторить 3D</Button>
        </div>
      </div>
    );
  }
}
