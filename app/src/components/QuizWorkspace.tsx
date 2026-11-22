import { ListChecks } from "./icons";
import { getFlightStack } from "../config/flight-stacks";
import { useStackStore } from "../store/stack-store";
import { useWorkspaceStore } from "../store/workspace-store";
import { ComponentQuiz } from "./ComponentQuiz";
import { StackSelector } from "./StackSelector";

export function QuizWorkspace() {
  const assemblyStackId = useStackStore((state) => state.selectedStackId);
  const quizTopics = useWorkspaceStore((state) => state.quizTopics);
  const quizStackId = useWorkspaceStore((state) => state.quizStackId);
  const setQuizStackId = useWorkspaceStore((state) => state.setQuizStackId);
  const selectedStackId = quizStackId ?? assemblyStackId;
  const stack = getFlightStack(selectedStackId);

  return (
    <main className="quiz-workspace" aria-labelledby="quiz-workspace-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">ДОПОЛНИТЕЛЬНЫЙ МОДУЛЬ · БЕЗ 3D-СЦЕНЫ</div>
        <h1 id="quiz-workspace-title">Самопроверка по устройству стека и сборке</h1>
        <p>Вопросы о компонентах {stack.brand} {stack.model} и о типичных ошибках сборки. Ответы сопровождаются короткими объяснениями.</p>
      </header>
      <StackSelector stackId={selectedStackId} onStackChange={setQuizStackId} />
      <div className="quiz-workspace-body">
        <ComponentQuiz key={`${selectedStackId}:${quizTopics?.join(",") ?? "all"}`} stackId={selectedStackId} />
        <aside className="quiz-workspace-note">
          <ListChecks size={20} aria-hidden="true" />
          <div>
            <strong>Как проходить</strong>
            <p>Выберите ответ, прочитайте объяснение и переходите к следующему вопросу. После сборки можно пройти только вопросы по темам, где были ошибки.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
