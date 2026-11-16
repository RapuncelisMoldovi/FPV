import { lazy, Suspense } from "react";
import { CircuitBoard, ListChecks, Wrench } from "lucide-react";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { FreeAssembly } from "./components/FreeAssembly";
import { WorkspaceLoading } from "./components/WorkspaceLoading";
import { useWorkspaceStore } from "./store/workspace-store";
import "./App.css";

const QuizWorkspace = lazy(() => import("./components/QuizWorkspace").then((module) => ({ default: module.QuizWorkspace })));

export default function App() {
  const workspace = useWorkspaceStore((state) => state.workspace);
  const showWorkspace = useWorkspaceStore((state) => state.showWorkspace);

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
      </header>

      <SegmentedControl
        className="workspace-switch"
        aria-label="Раздел приложения"
        value={workspace}
        onValueChange={(next) => { if (next) showWorkspace(next); }}
      >
        <SegmentedControlIndicator />
        <SegmentedControlItem value="free">
          <Wrench size={18} aria-hidden="true" /> Свободная сборка
        </SegmentedControlItem>
        <SegmentedControlItem value="quiz">
          <ListChecks size={18} aria-hidden="true" /> Самопроверка
        </SegmentedControlItem>
      </SegmentedControl>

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
