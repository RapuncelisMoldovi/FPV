import { ListChecks } from "lucide-react";
import { getFlightStack } from "../config/flight-stacks";
import { useLessonStore } from "../store/lesson-store";
import { ComponentQuiz } from "./ComponentQuiz";
import { StackSelector } from "./LessonPanels";

export function QuizWorkspace() {
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);

  return (
    <main className="quiz-workspace" aria-labelledby="quiz-workspace-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">ДОПОЛНИТЕЛЬНЫЙ МОДУЛЬ · БЕЗ 3D-СЦЕНЫ</div>
        <h1 id="quiz-workspace-title">Самопроверка по устройству стека</h1>
        <p>Три вопроса о компонентах и подключениях {stack.brand} {stack.model}. Ответы сопровождаются короткими объяснениями.</p>
      </header>
      <StackSelector />
      <div className="quiz-workspace-body">
        <ComponentQuiz key={selectedStackId} />
        <aside className="quiz-workspace-note">
          <ListChecks size={20} aria-hidden="true" />
          <div>
            <strong>Как проходить</strong>
            <p>Выберите ответ, прочитайте объяснение и переходите к следующему вопросу. Результат можно улучшить повторным прохождением.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
