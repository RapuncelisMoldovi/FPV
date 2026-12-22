import { ListChecks } from "./icons";
import { useSearchParams } from "react-router";
import { QUIZ_TOPIC_IDS, type QuizTopicId } from "../config/component-quiz";
import { FLIGHT_STACKS, getFlightStack, type StackId } from "../config/flight-stacks";
import { useStackStore } from "../store/stack-store";
import { ComponentQuiz } from "./ComponentQuiz";
import { StackSelector } from "./StackSelector";

export function QuizWorkspace() {
  const assemblyStackId = useStackStore((state) => state.selectedStackId);
  const [searchParams, setSearchParams] = useSearchParams();
  const stackParam = searchParams.get("stack");
  const selectedStackId = isStackId(stackParam) ? stackParam : assemblyStackId;
  const quizTopics = readTopics(searchParams.get("topics"));
  const updateParam = (key: "stack" | "topics", value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next);
  };
  const stack = getFlightStack(selectedStackId);

  return (
    <main id="main-content" className="quiz-workspace" aria-labelledby="quiz-workspace-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">ДОПОЛНИТЕЛЬНЫЙ МОДУЛЬ · БЕЗ 3D-СЦЕНЫ</div>
        <h1 id="quiz-workspace-title" tabIndex={-1}>Самопроверка по устройству стека и сборке</h1>
        <p>Вопросы по устройству, сборке, пайке, настройке и проверке FPV-дрона на примере {stack.brand} {stack.model}. Ответы сопровождаются короткими объяснениями.</p>
      </header>
      <StackSelector stackId={selectedStackId} onStackChange={(stackId) => updateParam("stack", stackId)} />
      <div className="quiz-workspace-body">
        <ComponentQuiz
          key={selectedStackId}
          stackId={selectedStackId}
          topics={quizTopics}
          onTopicsChange={(next) => updateParam("topics", next.length > 0 ? next.join(",") : null)}
        />
        <aside className="quiz-workspace-note">
          <ListChecks size={20} aria-hidden="true" />
          <div>
            <strong>Как проходить</strong>
            <p>Отметьте одну или несколько тем, выберите ответ и разберите объяснение. После сборки можно выбрать темы ошибок своей сборки или повторить ошибки прошлой попытки.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}

function isStackId(value: string | null): value is StackId {
  return FLIGHT_STACKS.some((stack) => stack.id === value);
}

function readTopics(value: string | null): QuizTopicId[] | null {
  const topics = [...new Set(value?.split(",").filter((topic): topic is QuizTopicId => QUIZ_TOPIC_IDS.includes(topic as QuizTopicId)) ?? [])];
  return topics.length > 0 ? topics : null;
}
