"use client";
import { formatConceptLabel } from "@/lib/concept-label";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import styles from "./quiz-results.module.css";
import { fetchQuiz, QuizLoadError, readQuizDraft, writeQuizDraft, emptyDraft, type QuizPreparation } from "@/lib/quiz-client";
import { QuestionChoices } from "./question-choices";
import { QuestionContent } from "./question-content";

type CourseChapter = { id: string; idx: number; title?: string; status: "locked" | "open" | "passed" };
type CourseResponse = { course?: { topic?: string; qualityPolicyVersion?: number | null }; chapters: CourseChapter[] };
type Result = { remediation?: string | null; score: number; passed: boolean; complete?: boolean; nextChapterIdx?: number | null; answers: { prompt: string; response: string; score: number; feedback: string; modelAnswer: string; missedConcept: string | null }[] };

async function fetchReadyJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (response.status === 202 || !response.ok) {
    const body = await response.json().catch(() => null) as { error?: { retryable?: boolean; code?: string; message?: string } } | null;
    throw new QuizLoadError(response.status, response.status === 202 || body?.error?.retryable === true, body?.error?.code === "generation_failed", body?.error?.message);
  }
  return response.json();
}

const retryReadyContent = (failureCount: number, error: Error) => error instanceof QuizLoadError && !error.generationFailed && error.retryable && failureCount < 4;
const retryReadyContentDelay = () => 100;

export function QuizPage() {
  const params = useParams<{ id: string; idx: string }>();
  return <QuizScreen key={`${params.id}:${params.idx}`} params={params} />;
}

function QuizScreen({ params }: { params: { id: string; idx: string } }) {
  const queryClient = useQueryClient();
  const draftKey = `newton:quiz-draft:${params.id}:${params.idx}`;
  const [draft, setDraft] = useState(() => readQuizDraft(draftKey));
  const [saved, setSaved] = useState<boolean | null>(null);
  const [result, setResult] = useState<Result | null>(null); const [error, setError] = useState(""); const [isSubmitting, setIsSubmitting] = useState(false); const [gradingStage, setGradingStage] = useState(0); const [stale, setStale] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const promptId = useId();
  const promptRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const focusPromptOnNavigation = useRef(false);
  const gradingMessages = ["Sending your answers…", "Codex is reading your responses…", "Comparing them with the rubric…", "Saving your result…"];
  useEffect(() => { if (!isSubmitting) return; const timer = window.setInterval(() => setGradingStage((stage) => (stage + 1) % gradingMessages.length), 3500); return () => window.clearInterval(timer); }, [isSubmitting, gradingMessages.length]);
  const courseQuery = useQuery<CourseResponse>({ queryKey: ["course", params.id], queryFn: () => fetchReadyJson(`/api/courses/${params.id}`), retry: false });
  const chapter = courseQuery.data?.chapters.find((item) => item.idx === Number(params.idx));
  const reviewed = Boolean(courseQuery.data?.course?.qualityPolicyVersion);
  const quiz = useQuery<QuizPreparation>({ queryKey: ["quiz-v2", params.id, params.idx], enabled: Boolean(chapter?.id) && chapter?.status !== "locked", queryFn: () => fetchQuiz(`/api/chapters/${chapter?.id}/quiz`), retry: retryReadyContent, retryDelay: retryReadyContentDelay, refetchOnWindowFocus: false, refetchInterval: query => query.state.status !== "error" && query.state.data && "status" in query.state.data ? 1_000 : false, refetchIntervalInBackground: true });
  const assessment = quiz.data && "questions" in quiz.data ? quiz.data : undefined;
  const preparing = !quiz.isError && Boolean(quiz.data && "status" in quiz.data);
  const matchesDraft = draft.assessmentId === assessment?.assessmentId;
  const responses = matchesDraft ? draft.responses : {};
  const currentIndex = matchesDraft ? Math.min(draft.currentIndex, Math.max(0, (assessment?.questions.length ?? 1) - 1)) : 0;
  function saveDraft(next: typeof draft) { setDraft(next); setSaved(writeQuizDraft(draftKey, next)); }
  function setCurrentIndex(index: number) { saveDraft({ assessmentId: assessment?.assessmentId, responses, currentIndex: index }); }
  function setResponses(next: Record<string, string>) { saveDraft({ assessmentId: assessment?.assessmentId, responses: next, currentIndex }); }
  function clearDraft() { setDraft(emptyDraft()); setSaved(null); try { localStorage.removeItem(draftKey); } catch {} }
  const context = <div className="quiz-context"><Link href={`/course/${params.id}`}>{courseQuery.data?.course?.topic ?? "Back to course"}</Link><p>Chapter {Number(params.idx) + 1}{chapter?.title ? ` · ${chapter.title}` : ""}</p></div>;
  const returnLink = <Link className="quiz-return" href={`/course/${params.id}/ch/${params.idx}`}>Back to chapter</Link>;

  useEffect(() => {
    // Validation owns focus; ordinary navigation must not override its explanation.
    if (error) errorRef.current?.focus();
    else if (result) resultRef.current?.focus();
    else if (focusPromptOnNavigation.current) promptRef.current?.focus();
    focusPromptOnNavigation.current = false;
  }, [error, currentIndex, result]);
  function navigateQuestion(index: number) {
    focusPromptOnNavigation.current = true;
    setError("");
    setCurrentIndex(index);
  }
  const recovery = useMutation({ mutationFn: async () => {
    if (reviewed && quiz.error instanceof QuizLoadError && quiz.error.generationFailed) {
      const response = await fetch(`/api/chapters/${chapter?.id}/quiz/retry`, { method: "POST" });
      if (!response.ok) throw new Error("Could not restart quiz preparation. Try again.");
    }
    await (courseQuery.isError ? courseQuery.refetch() : quiz.refetch());
  }, retry: false });
  useEffect(() => {
    if (!quiz.data || !chapter || !courseQuery.data) return;
    const next = courseQuery.data.chapters.find((item) => item.idx > chapter.idx && item.status === "open");
    if (next) {
      void queryClient.prefetchQuery({
        queryKey: ["chapter", next.id],
        queryFn: () => fetchReadyJson(`/api/chapters/${next.id}`),
        retry: retryReadyContent,
        retryDelay: retryReadyContentDelay,
      });
    }
  }, [chapter, courseQuery.data, params.id, quiz.data, queryClient]);
  const questions = assessment?.questions ?? []; const question = questions[currentIndex];
  async function submit() {
    if (isSubmitting) return;
    const unansweredIndex = questions.findIndex((item) => !responses[item.id]?.trim());
    if (unansweredIndex !== -1) {
      setCurrentIndex(unansweredIndex);
      setError(`Answer question ${unansweredIndex + 1} before submitting. Your other answers are kept${saved === false ? " in this tab" : " on this device"}.`);
      return;
    }
    setError(""); setIsSubmitting(true); setGradingStage(0);
    try {
      if (!chapter) throw new Error("Could not find chapter");
      const response = await fetch(`/api/chapters/${chapter.id}/attempts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ assessmentId: assessment?.assessmentId, answers: questions.map((item) => ({ questionId: item.id, response: responses[item.id] })) }) });
      const body = await response.json();
      if (!response.ok) { if (response.status === 409 || response.status === 404) setStale(true); setError(body?.error?.message ?? "Could not submit the QnA."); return; }
      clearDraft(); setResult(body);
      void queryClient.invalidateQueries({ queryKey: ["study"] });
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    } catch { setError("Could not reach the tutor. Please try again."); }
    finally { setIsSubmitting(false); }
  }
  if (preparing) return <main id="main-content" tabIndex={-1} className="reading-shell">{context}<h1 className="display text-3xl">QnA still preparing</h1><p role="status" className="ui mt-5">Your questions are being written and reviewed. This page updates automatically when they are ready.</p>{returnLink}</main>;
  if (recovery.isPending || courseQuery.isLoading || quiz.isLoading || (courseQuery.isError && courseQuery.isFetching) || (quiz.isError && quiz.isFetching)) {
    return <main id="main-content" tabIndex={-1} className="reading-shell ui text-sm text-[var(--muted)]"><p role="status" className="loading-state">{courseQuery.isFetching ? "Loading your QnA…" : "Preparing your QnA…"}</p></main>;
  }
  const loadError = courseQuery.isError ? courseQuery.error : quiz.error;
  const unavailableStatus = loadError instanceof QuizLoadError ? loadError.status : undefined;
  const missingChapter = !courseQuery.isError && !chapter;
  const lockedChapter = chapter?.status === "locked" || unavailableStatus === 403;
  const unavailable = missingChapter || lockedChapter || unavailableStatus === 404;
  if (courseQuery.isError || quiz.isError || unavailable || !question) {
    const pending = unavailableStatus === 202;
    const message = lockedChapter ? "This chapter is locked. Complete the earlier chapters before taking its QnA."
      : unavailable ? "This chapter is unavailable. Return to the course to choose a chapter."
      : pending ? "Your QnA is still being prepared. Try again in a moment, or return to the chapter while you wait."
      : loadError instanceof QuizLoadError && loadError.generationFailed ? loadError.message
      : "Could not load this QnA. Try again, or return to the chapter.";
    return <main id="main-content" tabIndex={-1} className="reading-shell">
      {context}<h1 className="display mt-8 text-4xl leading-none">{unavailable ? "QnA unavailable" : pending ? "QnA still preparing" : "Could not load QnA"}</h1>
      <p role={pending ? "status" : "alert"} className="ui mt-5 text-sm text-[var(--muted)]">{message}</p>
      {recovery.isError ? <p role="alert" className="ui mt-4 text-sm text-[var(--accent-dark)]">{recovery.error.message}</p> : null}
      {returnLink}<div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {!unavailable ? <button type="button" className="button-primary ui" onClick={() => recovery.mutate()}>Try again</button> : null}
      </div>
    </main>;
  }
  if (result) { const missedConcepts = [...new Set(result.answers.flatMap((answer) => answer.missedConcept?.trim() ? [answer.missedConcept.trim()] : []))]; const hasNextChapter = !result.complete && result.nextChapterIdx != null; const nextHref = hasNextChapter ? `/course/${params.id}/ch/${result.nextChapterIdx}` : `/course/${params.id}`; return <main id="main-content" tabIndex={-1} className={`page-shell assessment-text ${styles.results}`}><div className={styles.content}><section className={styles.summary}><p className={styles.meta}>Chapter {Number(params.idx) + 1} assessment</p><div className={styles.titleRow}><h1 ref={resultRef} tabIndex={-1} className={`display ${styles.title}`}>{result.passed ? "Chapter complete" : "Keep going"}</h1><p className={styles.score}><span>{Math.round(result.score * 100)}%</span> score</p></div><p className="assessment-body mt-3 text-[var(--muted)]">{result.passed ? "You passed this assessment. Durable mastery needs evidence from later recall and unfamiliar problems." : "Review the feedback, then try a fresh QnA."}</p></section>
    {missedConcepts.length > 0 ? <section aria-labelledby="missed-concepts-heading" className="mt-8">
      <h2 id="missed-concepts-heading" className="display text-2xl">Concepts to revisit</h2>
      <p className="assessment-body mt-2 text-[var(--muted)]">{result.passed ? "Your score passes, but this attempt still shows gaps. Review these concepts in the chapter:" : "This attempt shows gaps in these concepts:"}</p>
      <ul className="assessment-body mt-3 list-disc space-y-1 pl-6">{missedConcepts.map((concept) => <li key={concept}>{formatConceptLabel(concept)}</li>)}</ul>
    </section> : null}
    {!result.passed && result.remediation ? <section aria-labelledby="remediation-heading" className="mt-6">
      <h2 id="remediation-heading" className="display text-2xl">Before trying again</h2>
      <p className="assessment-body mt-2 whitespace-pre-line text-[var(--muted)]">{result.remediation}</p>
    </section> : null}
    <div className={styles.answers}>{result.answers.map((answer, index) => <div className={`${styles.answer} ${answer.score >= 0.8 ? "answer-review--correct" : "answer-review--incorrect"}`} key={`${answer.prompt}-${index}`}>
      <h2 className={styles.question}>{index + 1}. <QuestionContent text={answer.prompt.split(/\n\s*\n/)[0]} inline /></h2>
      {answer.prompt.split(/\n\s*\n/).length > 1 ? <QuestionContent text={answer.prompt.split(/\n\s*\n/).slice(1).join("\n\n")} /> : null}
      <p className="assessment-body answer-response whitespace-pre-wrap" aria-label={answer.score >= 0.8 ? "Correct answer" : "Incorrect answer"}><span className="font-semibold">Your answer: </span><QuestionContent text={answer.response} inline /></p>
      <p className={`assessment-body whitespace-pre-wrap ${answer.score >= 0.8 ? "answer-feedback" : "answer-explanation"}`}><span className="font-semibold">{answer.score >= 0.8 ? "Feedback: " : "Explanation: "}</span>{answer.feedback}</p>
      <p className="assessment-body whitespace-pre-wrap"><span className="font-semibold">Model answer: </span><QuestionContent text={answer.modelAnswer} inline /></p>
    </div>)}</div><div className={styles.actions}><Link href={result.passed ? nextHref : `/course/${params.id}/ch/${params.idx}/quiz`} onClick={() => { if (!result.passed) { setResult(null); clearDraft(); if (reviewed) void queryClient.resetQueries({ queryKey: ["quiz-v2", params.id, params.idx] }); else void queryClient.invalidateQueries({ queryKey: ["quiz-v2", params.id, params.idx] }); } }} className="button-primary ui">{result.passed ? result.complete ? "View completed course" : hasNextChapter ? "Continue" : "View course" : "Try again"}</Link><Link href={`/course/${params.id}/ch/${params.idx}`} className={styles.reviewLink}>Review chapter</Link></div></div></main>; }
  const answered = questions.filter(item => responses[item.id]).length;
  const [prompt, ...details] = question.prompt.split(/\n\s*\n/);
  return <main id="main-content" tabIndex={-1} className="reading-shell quiz-shell">
    {context}<header className="quiz-header"><div className="quiz-progress-label"><span>{currentIndex + 1} / {questions.length}</span><span>{answered} answered</span></div><progress className="quiz-progress" value={answered} max={questions.length} aria-label="Questions answered" />
      {assessment?.coverage?.length ? <details className="quiz-coverage"><summary>Learning objectives covered</summary><ul>{assessment.coverage.map(objective => <li key={objective.objectiveIndex}>{objective.description}<span>Questions {objective.questionNumbers.join(", ")}</span></li>)}</ul></details> : null}
      <details className="quiz-overview"><summary>Go to a question</summary><nav aria-label="Questions">{questions.map((item, index) => <button type="button" className="button-secondary ui" key={item.id} disabled={isSubmitting} aria-current={index === currentIndex ? "step" : undefined} aria-label={`Question ${index + 1}, ${responses[item.id] ? "answered" : "unanswered"}`} onClick={() => navigateQuestion(index)}>{index + 1}<span aria-hidden="true">{responses[item.id] ? " ✓" : ""}</span></button>)}</nav></details>
    </header>
    <h1 id={promptId} ref={promptRef} tabIndex={-1} className="display assessment-prompt"><QuestionContent text={prompt} inline /></h1>
    {details.length > 0 ? <QuestionContent text={details.join("\n\n")} /> : null}
    <div role="radiogroup" aria-labelledby={promptId}><QuestionChoices name={question.id} options={question.options} selected={responses[question.id]} disabled={isSubmitting} onChange={option => { setResponses({ ...responses, [question.id]: option }); setError(""); }} /></div>
    <p role="status" className="quiz-save-status">{saved === false ? "Your browser could not save this draft. Keep this tab open until you submit." : saved || (matchesDraft && answered) ? "Draft saved on this device." : "Your answers will be saved on this device as you go."}</p>
    {stale ? <button className="button-secondary mt-4" type="button" onClick={() => { clearDraft(); setStale(false); setError(""); void quiz.refetch(); }}>Reload quiz</button> : null}
    {error ? <p ref={errorRef} tabIndex={-1} className="ui mt-4 text-sm" role="alert">{error}</p> : null}
    {isSubmitting ? <p className="ui mt-6" role="status" aria-live="polite">{gradingMessages[gradingStage]}</p> : null}
    <div className="quiz-actions"><button type="button" disabled={isSubmitting || currentIndex === 0} onClick={() => navigateQuestion(currentIndex - 1)} className="button-secondary ui">Previous question</button><button type="button" disabled={isSubmitting} onClick={() => { if (currentIndex + 1 < questions.length) navigateQuestion(currentIndex + 1); else void submit(); }} className="button-primary ui">{isSubmitting ? "Grading your answers…" : currentIndex + 1 < questions.length ? "Next question" : "Submit answers"}</button></div>
    {!isSubmitting ? returnLink : null}
  </main>;
}
