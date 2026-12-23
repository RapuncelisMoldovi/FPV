import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ListChecks, RotateCcw, TriangleAlert } from "./icons";
import { Button } from "@ui-sdk/react/button";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { MISTAKE_TYPES } from "../../../features/free-assembly/mistakes.js";
import {
  QUIZ_TESTS,
  QUIZ_TOPIC_GROUPS,
  QUIZ_TOPIC_LABELS,
  createQuizSeed,
  filterQuizByTopics,
  getComponentQuiz,
  getQuizTestQuestions,
  shuffleQuizOptions,
  type QuizTestId,
  type QuizTopicId,
} from "../config/component-quiz";
import type { StackId } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { loadLastQuizAttempt, recordQuizAttempt } from "../store/quiz-history";
import { QUIZ_REVIEW_SESSION_SIZE, getDueQuizReviews, recordQuizReviews } from "../store/quiz-review";
import { useStackStore } from "../store/stack-store";

interface ComponentQuizProps {
  stackId?: StackId;
  topics: readonly QuizTopicId[] | null;
  /** Receives the topics chosen in the quiz, so that the address bar holds them too. */
  onTopicsChange?: (topics: QuizTopicId[]) => void;
}

export function ComponentQuiz({ stackId, topics, onTopicsChange }: ComponentQuizProps) {
  const globalStackId = useStackStore((state) => state.selectedStackId);
  const selectedStackId = stackId ?? globalStackId;
  const mistakes = useFreeAssemblyStore((state) => state.mistakes);
  const mistakeTopics = MISTAKE_TYPES.filter((type) => mistakes.some((entry) => entry.type === type));
  const topicsKey = (topics ?? []).join(",");
  const [selectedTopics, setSelectedTopics] = useState<QuizTopicId[]>(() => [...(topics ?? [])]);
  const [started, setStarted] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [seed, setSeed] = useState(createQuizSeed);
  const [incorrectQuestionIds, setIncorrectQuestionIds] = useState<string[]>([]);
  const [questionFilter, setQuestionFilter] = useState<string[] | null>(null);
  const [dueReviews, setDueReviews] = useState(() => getDueQuizReviews(selectedStackId));
  // The address bar holds the chosen topics too; the router shows a written address back a moment later.
  const [writtenTopicsKey, setWrittenTopicsKey] = useState<string | null>(null);
  const [followedTopicsKey, setFollowedTopicsKey] = useState(topicsKey);
  const [testsLeftByAddress, setTestsLeftByAddress] = useState(0);
  const introHeadingRef = useRef<HTMLHeadingElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  if (followedTopicsKey !== topicsKey) {
    setFollowedTopicsKey(topicsKey);
    setWrittenTopicsKey(null);
    if (writtenTopicsKey !== topicsKey) {
      // The topics changed from outside the quiz: follow them and leave a test that belongs to another selection.
      setSelectedTopics([...(topics ?? [])]);
      setQuestionFilter(null);
      setQuestionIndex(0);
      setSelectedAnswer(null);
      setScore(0);
      setCompleted(false);
      setIncorrectQuestionIds([]);
      if (started) setTestsLeftByAddress((count) => count + 1);
      setStarted(false);
    }
  }

  const bank = useMemo(() => getComponentQuiz(selectedStackId), [selectedStackId]);
  const previousAttempt = useMemo(
    () => loadLastQuizAttempt(selectedStackId, selectedTopics.length > 0 ? selectedTopics : null),
    [selectedStackId, selectedTopics],
  );
  const availableTopics = selectedTopics.length > 0 ? selectedTopics : null;
  const availableQuestions = useMemo(() => filterQuizByTopics(bank, availableTopics), [bank, availableTopics]);
  const questions = useMemo(() => {
    const filtered = questionFilter
      ? questionFilter.flatMap((id) => availableQuestions.filter((question) => question.id === id))
      : availableQuestions;
    return shuffleQuizOptions(filtered, seed);
  }, [availableQuestions, questionFilter, seed]);
  const readyTests = useMemo(
    () => QUIZ_TESTS.map((test) => ({ test, count: getQuizTestQuestions(selectedStackId, test.id).length })),
    [selectedStackId],
  );
  const dueReviewSession = dueReviews.slice(0, QUIZ_REVIEW_SESSION_SIZE);
  const dueReviewQuestions = dueReviewSession.flatMap((entry) => bank.filter((question) => question.id === entry.questionId));
  const dueReviewCount = dueReviews.filter((entry) => bank.some((question) => question.id === entry.questionId)).length;
  const question = questions[questionIndex];
  const answered = selectedAnswer !== null;
  const lastQuestion = questionIndex === questions.length - 1;

  useEffect(() => {
    if (started && !completed && questions.length > 0) questionHeadingRef.current?.focus();
  }, [started, completed, questionIndex, questions.length]);

  useEffect(() => {
    if (!answered || completed) return;
    document.querySelector<HTMLElement>(".quiz-next")?.focus();
  }, [answered, completed]);

  useEffect(() => {
    if (completed) resultRef.current?.focus();
  }, [completed]);

  // A test left because the address bar changed returns focus to the topic picker.
  useEffect(() => {
    if (testsLeftByAddress === 0) return;
    requestAnimationFrame(() => { if (document.activeElement === document.body) introHeadingRef.current?.focus(); });
  }, [testsLeftByAddress]);

  const toggleTopic = (topic: QuizTopicId) => {
    const next = selectedTopics.includes(topic) ? selectedTopics.filter((item) => item !== topic) : [...selectedTopics, topic];
    changeTopics(next);
  };

  const changeTopics = (next: QuizTopicId[]) => {
    setSelectedTopics(next);
    if (!onTopicsChange) return;
    const key = next.join(",");
    setWrittenTopicsKey(key === topicsKey ? null : key);
    onTopicsChange(next);
  };

  const focusIntroIfFocusLost = () => {
    requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) introHeadingRef.current?.focus();
    });
  };

  const clearTopics = () => {
    changeTopics([]);
    focusIntroIfFocusLost();
  };

  const startQuiz = (filter: string[] | null) => {
    setQuestionFilter(filter);
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setCompleted(false);
    setIncorrectQuestionIds([]);
    setStarted(true);
  };

  const startReadyTest = (testId: QuizTestId) => {
    const testQuestions = getQuizTestQuestions(selectedStackId, testId);
    if (testQuestions.length === 0) return;
    const testTopics = [...new Set(testQuestions.map((item) => item.topic).filter((topic): topic is QuizTopicId => topic !== null))];
    changeTopics(testTopics);
    startQuiz(testQuestions.map((item) => item.id));
  };

  const answer = (option: string) => {
    if (answered || !question) return;
    setSelectedAnswer(option);
    if (option === question.answer) setScore((value) => value + 1);
    else setIncorrectQuestionIds((ids) => ids.includes(question.id) ? ids : [...ids, question.id]);
  };

  const refreshDueReviews = () => {
    setDueReviews(getDueQuizReviews(selectedStackId));
  };

  const next = () => {
    if (!answered || !question) return;
    if (lastQuestion) {
      const completedAt = Date.now();
      recordQuizAttempt({
        stackId: selectedStackId,
        topics: selectedTopics.length > 0 ? [...selectedTopics] : null,
        score,
        total: questions.length,
        incorrectQuestionIds,
        completedAt,
      });
      recordQuizReviews({ stackId: selectedStackId, questionIds: questions.map((item) => item.id), incorrectQuestionIds, completedAt });
      refreshDueReviews();
      setCompleted(true);
      return;
    }
    setQuestionIndex((value) => value + 1);
    setSelectedAnswer(null);
  };

  const restart = () => {
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setCompleted(false);
    setSeed(createQuizSeed());
    setIncorrectQuestionIds([]);
    setStarted(true);
  };

  const chooseAnotherTest = () => {
    setQuestionFilter(null);
    changeTopics([]);
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setCompleted(false);
    setIncorrectQuestionIds([]);
    setStarted(false);
    setSeed(createQuizSeed());
    refreshDueReviews();
    focusIntroIfFocusLost();
  };

  const startDueReview = () => {
    if (dueReviewQuestions.length === 0) return;
    const topics = [...new Set(dueReviewQuestions.map((item) => item.topic).filter((topic): topic is QuizTopicId => topic !== null))];
    changeTopics(topics);
    startQuiz(dueReviewQuestions.map((item) => item.id));
  };

  return (
    <section className="panel quiz-panel" aria-labelledby="quiz-title">
      <div className="panel-heading">
        <h2 id="quiz-title">Самопроверка</h2>
        <ListChecks size={19} aria-hidden="true" />
      </div>

      {!started ? (
        <div className="quiz-intro">
          {dueReviewCount > 0 && (
            <div className="quiz-due">
              <h3>Повторение</h3>
              <p>К повторению: {dueReviewCount}. За одну сессию — до {QUIZ_REVIEW_SESSION_SIZE} вопросов.</p>
              <Button className="secondary-action" onClick={startDueReview}>
                Повторить просроченные
              </Button>
            </div>
          )}
          <div className="quiz-ready-tests">
            <h3>Готовые тесты</h3>
            <p>Короткие подборки по главам методички: аккумулятор, пайка, платы и моторы, видео и проверка.</p>
            <ul className="quiz-test-list">
              {readyTests.map(({ test, count }) => (
                <li key={test.id}>
                  <Button
                    className="quiz-test-card"
                    data-quiz-test={test.id}
                    onClick={() => startReadyTest(test.id)}
                    title={`Начать тест «${test.title}»`}
                  >
                    <span className="quiz-test-copy">
                      <strong>{test.title}</strong>
                      <small>{test.summary}</small>
                    </span>
                    <span className="quiz-test-count">Вопросов: {count}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
          <h3 ref={introHeadingRef} tabIndex={-1}>Темы теста</h3>
          <p>Отметьте одну или несколько тем. В тесте встретятся вопросы по устройству, сборке, пайке, настройке и проверке FPV-дрона.</p>
          <div className="quiz-topic-groups">
            {QUIZ_TOPIC_GROUPS.map((group) => (
              <div className="quiz-topic-group" role="group" aria-label={`Темы: ${group.label}`} key={group.id}>
                <span className="mono-label">{group.label}</span>
                <div className="quiz-topic-chips">
                  {group.topics.map((topic) => {
                    const selected = selectedTopics.includes(topic);
                    return (
                      <Button
                        key={topic}
                        className={selected ? "quiz-topic-chip selected" : "quiz-topic-chip"}
                        aria-pressed={selected}
                        onClick={() => toggleTopic(topic)}
                      >
                        {QUIZ_TOPIC_LABELS[topic]}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="quiz-selection-summary">
            <span>Вопросов по выбору: {availableQuestions.length} из {bank.length}</span>
            {selectedTopics.length > 0 && <Button className="secondary-action" onClick={clearTopics}>Сбросить выбор</Button>}
          </div>
          {previousAttempt && (
            <div className="quiz-previous">
              <span>Прошлый результат: {previousAttempt.score} / {previousAttempt.total} · ошибок: {previousAttempt.incorrectQuestionIds.length}</span>
              {previousAttempt.incorrectQuestionIds.length > 0 && (
                <Button className="secondary-action" onClick={() => startQuiz(previousAttempt.incorrectQuestionIds)}>
                  Повторить ошибки прошлой попытки
                </Button>
              )}
            </div>
          )}
          <Button className="contact-button" onClick={() => startQuiz(null)} disabled={availableQuestions.length === 0} data-variant="accent">
            <ListChecks size={18} /> Начать самопроверку
          </Button>
          {mistakeTopics.length > 0 && (
            <Button className="secondary-action quiz-mistake-topics" onClick={() => changeTopics(mistakeTopics)}>
              <TriangleAlert size={15} /> Выбрать темы ошибок сборки ({mistakeTopics.length})
            </Button>
          )}
        </div>
      ) : questions.length === 0 || !question ? (
        <div className="quiz-intro">
          <p>По выбранным темам вопросов не найдено. Сбросьте фильтр или выберите другой стек.</p>
          <Button className="contact-button" onClick={chooseAnotherTest} data-variant="accent">
            <ListChecks size={18} /> Показать все вопросы
          </Button>
        </div>
      ) : completed ? (
        <div ref={resultRef} className="quiz-result" tabIndex={-1} role="group" aria-label="Результат самопроверки">
          <span className="mono-label">РЕЗУЛЬТАТ</span>
          <strong>{score} / {questions.length}</strong>
          <p>{score === questions.length ? "Все ответы верны. Можно переходить к практике или повторить устройство другого стека." : "Разберите объяснения к вопросам и попробуйте ещё раз."}</p>
          {selectedTopics.length > 0 && <p className="quiz-result-topics">Темы: {selectedTopics.map((topic) => QUIZ_TOPIC_LABELS[topic]).join(", ")}</p>}
          {incorrectQuestionIds.length > 0 && (
            <div className="quiz-review">
              <h3>Разберите ошибки</h3>
              <ul>
                {questions.filter((item) => incorrectQuestionIds.includes(item.id)).map((item) => (
                  <li key={item.id}>
                    <span>{item.prompt}</span>
                    <strong>Правильный ответ: {item.answer}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button className="contact-button" onClick={restart} data-variant="accent">
            <RotateCcw size={18} /> Пройти ещё раз
          </Button>
          <Button className="secondary-action quiz-another" onClick={chooseAnotherTest}>
            Выбрать другой тест
          </Button>
        </div>
      ) : (
        <div className="quiz-question">
          <div className="quiz-progress">
            <span>Вопрос {questionIndex + 1} / {questions.length}</span>
            <span>{score} верно</span>
          </div>
          {selectedTopics.length > 0 && (
            <div className="quiz-active-topics" data-quiz-topics={selectedTopics.join(",")}>
              {selectedTopics.map((topic) => QUIZ_TOPIC_LABELS[topic]).join(", ")}
            </div>
          )}
          <h3 ref={questionHeadingRef} tabIndex={-1}>{question.prompt}</h3>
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

          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {answered ? `${selectedAnswer === question.answer ? "Верно" : `Неверно. Правильный ответ: ${question.answer}`}. ${question.explanation}` : ""}
          </p>
          {answered && (
            <div className={selectedAnswer === question.answer ? "quiz-feedback correct" : "quiz-feedback wrong"} aria-hidden="true">
              <strong>{selectedAnswer === question.answer ? "Верно" : `Неверно · правильный ответ: ${question.answer}`}</strong>
              <p>{question.explanation}</p>
            </div>
          )}

          {answered && (
            <Button className="contact-button quiz-next" onClick={next} data-variant="accent">
              {lastQuestion ? "Показать результат" : "Следующий вопрос"} <ArrowRight size={18} />
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
