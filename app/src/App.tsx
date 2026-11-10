import { useState } from "react";
import { CircuitBoard, ListChecks, RotateCcw, Wrench } from "lucide-react";
import { FreeAssembly } from "./components/FreeAssembly";
import { QuizWorkspace } from "./components/QuizWorkspace";
import { useFreeAssemblyStore } from "./store/free-assembly-store";
import "./App.css";

type Workspace = "free" | "quiz";

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace>("free");
  const resetFreeAssembly = useFreeAssemblyStore((state) => state.reset);
  const freeConfiguring = useFreeAssemblyStore((state) => state.configuring);

  const resetWorkspace = () => {
    if (workspace === "free") resetFreeAssembly();
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-mark"><CircuitBoard size={23} /></div>
          <div>
            <div className="brand-name">FPV / SOLDER LAB</div>
            <div className="brand-subtitle">Интерактивный курс электромонтажа</div>
          </div>
        </div>
        <div className="header-actions">
          {workspace === "free" && !freeConfiguring && (
            <button
              type="button"
              className="icon-button"
              onClick={resetWorkspace}
              title="Разобрать дрон"
              aria-label="Начать свободную сборку заново"
            >
              <RotateCcw size={18} />
            </button>
          )}
        </div>
      </header>

      <nav className="workspace-switch" aria-label="Раздел приложения">
        <button type="button" className={workspace === "free" ? "active" : ""} onClick={() => setWorkspace("free")} aria-pressed={workspace === "free"}>
          <Wrench size={18} /> Свободная сборка
        </button>
        <button type="button" className={workspace === "quiz" ? "active" : ""} onClick={() => setWorkspace("quiz")} aria-pressed={workspace === "quiz"}>
          <ListChecks size={18} /> Самопроверка
        </button>
      </nav>

      {workspace === "free" ? <FreeAssembly /> : <QuizWorkspace />}

      <footer className="app-footer">
        {workspace === "free" ? (
          <>
            <span><Wrench size={16} /> Монтаж в любом порядке · без баллов и сценария</span>
            <span>Перед питанием проверьте полярность и КЗ · пропеллеры сняты</span>
          </>
        ) : (
          <>
            <span><ListChecks size={16} /> Три вопроса · объяснение после каждого ответа</span>
            <span>Можно выбрать другой стек и пройти проверку повторно</span>
          </>
        )}
      </footer>
    </div>
  );
}
