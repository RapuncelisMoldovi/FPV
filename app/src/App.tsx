import { lazy, Suspense } from "react";
import { CircuitBoard, ListChecks, Wrench } from "./components/icons";
import { FreeAssembly } from "./components/FreeAssembly";
import { WorkspaceLoading } from "./components/WorkspaceLoading";
import { useFreeAssemblyStore } from "./store/free-assembly-store";
import { useWorkspaceStore } from "./store/workspace-store";
import "./App.css";

const SECTIONS = [
  { id: "free", label: "Свободная сборка", Icon: Wrench },
  { id: "quiz", label: "Самопроверка", Icon: ListChecks },
] as const;

const QuizWorkspace = lazy(() => import("./components/QuizWorkspace").then((module) => ({ default: module.QuizWorkspace })));

export default function App() {
  const workspace = useWorkspaceStore((state) => state.workspace);
  const showWorkspace = useWorkspaceStore((state) => state.showWorkspace);
  const stopMotorTest = useFreeAssemblyStore((state) => state.stopMotorTest);
  const openWorkspace = (next: "free" | "quiz") => {
    stopMotorTest();
    showWorkspace(next);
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
        <nav className="app-nav" aria-label="Разделы приложения">
          {SECTIONS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="app-nav-link"
              aria-current={workspace === id ? "page" : undefined}
              onClick={() => openWorkspace(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      {workspace === "free" ? <FreeAssembly /> : <Suspense fallback={<WorkspaceLoading />}><QuizWorkspace /></Suspense>}

      <footer className="app-footer">
        {workspace === "free" ? (
          <>
            <span><Wrench size={16} /> Монтаж в любом порядке · прогресс сохраняется в браузере</span>
            <span>Перед питанием проверьте полярность и КЗ · пропеллеры сняты</span>
          </>
        ) : (
          <>
            <span><ListChecks size={16} /> Вопросы по устройству стека и типичным ошибкам сборки · объяснение после каждого ответа</span>
            <span>Можно выбрать другой стек или темы ошибок своей сборки</span>
          </>
        )}
      </footer>
    </div>
  );
}
