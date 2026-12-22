import { lazy, Suspense, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import { CircuitBoard, ListChecks, Waves, Wrench } from "./components/icons";
import { FreeAssembly } from "./components/FreeAssembly";
import { WorkspaceLoading } from "./components/WorkspaceLoading";
import { useFreeAssemblyStore } from "./store/free-assembly-store";
import "./App.css";

const SECTIONS = [
  { id: "free", label: "Свободная сборка", Icon: Wrench, path: "/" },
  { id: "quiz", label: "Самопроверка", Icon: ListChecks, path: "/quiz" },
  { id: "service", label: "Сервис", Icon: Waves, path: "/service" },
] as const;

const QuizWorkspace = lazy(() => import("./components/QuizWorkspace").then((module) => ({ default: module.QuizWorkspace })));
const ServiceWorkspace = lazy(() => import("./components/ServiceWorkspace").then((module) => ({ default: module.ServiceWorkspace })));
const WORKSPACE_TITLES = { free: "Свободная сборка", quiz: "Самопроверка", service: "Сервисный бокс" } as const;

export default function App() {
  const location = useLocation();
  const workspace = location.pathname.startsWith("/service") ? "service" : location.pathname.startsWith("/quiz") ? "quiz" : "free";
  const previousWorkspace = useRef(workspace);
  const stopMotorTest = useFreeAssemblyStore((state) => state.stopMotorTest);
  const pauseTimer = useFreeAssemblyStore((state) => state.pauseTimer);
  const resumeTimer = useFreeAssemblyStore((state) => state.resumeTimer);

  useEffect(() => {
    if (workspace === "free") resumeTimer();
    else {
      // Any way out of the workbench, including the browser's Back and Forward, stops the motor test and the clock.
      stopMotorTest();
      pauseTimer();
    }
  }, [workspace, pauseTimer, resumeTimer, stopMotorTest]);

  useEffect(() => {
    document.title = `${WORKSPACE_TITLES[workspace]} — FPV / SOLDER LAB`;
    if (previousWorkspace.current === workspace) return;
    previousWorkspace.current = workspace;
    let observer: MutationObserver | null = null;
    const focusHeading = () => {
      const heading = document.querySelector<HTMLElement>("#main-content h1");
      if (!heading) return false;
      heading.focus();
      observer?.disconnect();
      return true;
    };
    const frame = requestAnimationFrame(() => {
      if (focusHeading()) return;
      observer = new MutationObserver(focusHeading);
      observer.observe(document.body, { childList: true, subtree: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [workspace]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">К содержимому</a>
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-mark"><CircuitBoard size={23} /></div>
          <div>
            <div className="brand-name">FPV / SOLDER LAB</div>
            <div className="brand-subtitle">Интерактивный курс электромонтажа</div>
          </div>
        </div>
        <nav className="app-nav" aria-label="Разделы приложения">
          {SECTIONS.map(({ id, label, Icon, path }) => (
            <Link
              key={id}
              to={path}
              className="app-nav-link"
              aria-current={workspace === id ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </header>

      {workspace === "free" ? <FreeAssembly /> : (
        <Suspense fallback={<WorkspaceLoading />}>
          {workspace === "quiz" ? <QuizWorkspace /> : <ServiceWorkspace />}
        </Suspense>
      )}

      <footer className="app-footer">
        {workspace === "free" ? (
          <>
            <span><Wrench size={16} /> Монтаж в любом порядке · прогресс сохраняется в браузере</span>
            <span>Перед питанием проверьте полярность и КЗ · пропеллеры сняты</span>
          </>
        ) : workspace === "quiz" ? (
          <>
            <span><ListChecks size={16} /> Вопросы по устройству, сборке, пайке, питанию и проверке дрона · объяснение после каждого ответа</span>
            <span>Можно выбрать стек, тему или повторить ошибки прошлой попытки</span>
          </>
        ) : (
          <>
            <span><Waves size={16} /> Четыре диагностических случая · проверки, показания и диагноз</span>
            <span>Сначала измерения, потом замена деталей</span>
          </>
        )}
      </footer>
    </div>
  );
}
