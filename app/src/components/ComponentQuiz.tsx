import { useState } from "react";
import { ArrowRight, ListChecks, RotateCcw, TriangleAlert } from "./icons";
import { Button } from "@ui-sdk/react/button";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { MISTAKE_LABELS, MISTAKE_TYPES } from "../../../features/free-assembly/mistakes.js";
import { filterQuizByTopics, getComponentQuiz } from "../config/component-quiz";
import type { StackId } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { useWorkspaceStore } from "../store/workspace-store";

export function ComponentQuiz({ stackId }: { stackId?: StackId }) {
  const globalStackId = useStackStore((state) => state.selectedStackId);
  const selectedStackId = stackId ?? globalStackId;
  const quizTopics = useWorkspaceStore((state) => state.quizTopics);
  const openQuiz = useWorkspaceStore((state) => state.openQuiz);
  const mistakes = useFreeAssemblyStore((state) => state.mistakes);
  const mistakeTopics = MISTAKE_TYPES.filter((type) => mistakes.some((entry) => entry.type === type));
  const questions = filterQuizByTopics(getComponentQuiz(selectedStackId), quizTopics);
  const [started, setStarted] = useState(quizTopics !== null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const question = questions[questionIndex]!;
  const answered = selectedAnswer !== null;
  const lastQuestion = questionIndex === questions.length - 1;

  const answer = (option: string) => {
    if (answered) return;
    setSelectedAnswer(option);
    if (option === question.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (!answered) return;
    if (lastQuestion) {
      setCompleted(true);
      return;
    }
    setQuestionIndex((value) => value + 1);
    setSelectedAnswer(null);
  };

  const restart = () => {
    setStarted(true);
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setCompleted(false);
  };

  return (
    <section className="panel quiz-panel" aria-labelledby="quiz-title">
      <div className="panel-heading">
        <h2 id="quiz-title">Самопроверка</h2>
        <ListChecks size={19} aria-hidden="true" />
      </div>

      {quizTopics && (
        <div className="quiz-topics" data-quiz-topics={quizTopics.join(",")}>
          <span>Темы: {quizTopics.map((topic) => MISTAKE_LABELS[topic]).join(", ")}</span>
          <Button className="secondary-action" onClick={() => openQuiz(null)}>Все вопросы</Button>
        </div>
      )}

      {!started ? (
        <div className="quiz-intro">
          <p>Вопросов: {questions.length}. Компоненты выбранного стека и типичные ошибки сборки.</p>
          <Button className="contact-button" onClick={() => setStarted(true)} data-variant="solid">
            <ListChecks size={18} /> Начать самопроверку
          </Button>
          {mistakeTopics.length > 0 && (
            <Button className="secondary-action quiz-mistake-topics" onClick={() => openQuiz(mistakeTopics)}>
              <TriangleAlert size={15} /> Только темы ошибок сборки ({mistakeTopics.length})
            </Button>
          )}
        </div>
      ) : completed ? (
        <div className="quiz-result" aria-live="polite">
          <span className="mono-label">РЕЗУЛЬТАТ</span>
          <strong>{score} / {questions.length}</strong>
          <p>{score === questions.length ? "Все ответы верны. Можно переходить к практике или повторить устройство другого стека." : "Разберите объяснения к вопросам и попробуйте ещё раз."}</p>
          <Button className="contact-button" onClick={restart} data-variant="solid">
            <RotateCcw size={18} /> Пройти ещё раз
          </Button>
        </div>
      ) : (
        <div className="quiz-question">
          <div className="quiz-progress">
            <span>Вопрос {questionIndex + 1} / {questions.length}</span>
            <span>{score} верно</span>
          </div>
          <h3>{question.prompt}</h3>
          <RadioGroup
            className="quiz-options"
            aria-label="Варианты ответа"
            value={selectedAnswer}
            disabled={answered}
            onValueChange={(option) => { if (option) answer(option); }}
          >
            {question.options.map((option) => {
              const correct = answered && option === question.answer;
              const wrong = answered && option === selectedAnswer && option !== question.answer;
              return (
                <label className={correct ? "quiz-option correct" : wrong ? "quiz-option wrong" : "quiz-option"} key={option}>
                  <Radio value={option} disabled={answered}>
                    <RadioIndicator />
                  </Radio>
                  {option}
                </label>
              );
            })}
          </RadioGroup>

          {answered && (
            <div className={selectedAnswer === question.answer ? "quiz-feedback correct" : "quiz-feedback wrong"} role="status">
              <strong>{selectedAnswer === question.answer ? "Верно" : `Неверно · правильный ответ: ${question.answer}`}</strong>
              <p>{question.explanation}</p>
            </div>
          )}

          {answered && (
            <Button className="contact-button quiz-next" onClick={next} data-variant="solid">
              {lastQuestion ? "Показать результат" : "Следующий вопрос"} <ArrowRight size={18} />
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
