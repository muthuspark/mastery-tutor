import type Database from "better-sqlite3";
import { observeSchedule, type ScheduleState } from "../study-policy";

const latencyTable = "| Requests | Low | Medium | High | Total |\n|---|---|---|---|---|\n| 1 | 0.20 | 0.08 | 0.02 | 0.30 |\n| 2 | 0.12 | 0.24 | 0.04 | 0.40 |\n| 3 | 0.03 | 0.09 | 0.18 | 0.30 |\n| Total | 0.35 | 0.41 | 0.24 | 1.00 |";
const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

export function correctProbabilityText(text: string): string {
  return text
    .replaceAll("p\\approx0.000204.", "p=0.")
    .replaceAll("\\approx0.005+.", "=0.005.")
    .replaceAll("Given the router fails, each service fails with probability 0.5", "Given the router fails, the two failures are conditionally independent and each service fails with probability 0.5")
    .replaceAll("Independence of *events* does not imply independence for their **complements**", "Independence of *events* does imply independence for their **complements**")
    .replaceAll("Recall from Chapter 0", "Recall from Chapter 1")
    .replaceAll("Adding a row gives the marginal distribution of latency: 0.35, 0.41, 0.24. Adding a column gives the marginal distribution of request count.", "Summing across each row gives the marginal distribution of request count: 0.30, 0.40, 0.30. Summing down each latency column gives the marginal distribution of latency: 0.35, 0.41, 0.24.")
    .replaceAll("The dashboard shows a day when a deploy happened and asks for the chance that A also failed that day.", "The dashboard picks a day at random from all days and asks for the chance that both a deploy and an A failure occurred on that day.")
    .replaceAll("Your earlier uncertainty about the '100% on those days' claim", "The distinction between a conditional probability and a joint probability")
    .replaceAll("Services X and Y each fail on 1% of days and are independent.", "Services X and Y each fail on 1% of days and are initially assumed independent.")
    .replaceAll("is deployed once a month and on those days", "is deployed on 0.5% of days and on those days")
    // Legacy explanations used attached display delimiters. Preserve their equations while normalizing layout.
    .replace(/\$\$([^\n]+?)\$\$/g, (_, equation: string) => `$$\n${equation}\n$$`);
}

type Question = { id: string; chapter_id: string; prompt: string; options: string; model_answer: string; rubric: string; concept_tag: string };
export function correctProbabilityQuestion(question: Question): Question {
  let prompt = correctProbabilityText(question.prompt);
  const options: string[] = JSON.parse(question.options);
  let model_answer = question.model_answer;
  let rubric = question.rubric;
  if (prompt.includes("a colleague computes P(three requests | high latency) = 0.60") || prompt.includes("a colleague uses the joint cell 0.18")) {
    prompt = prompt.replace("a colleague computes P(three requests | high latency) = 0.60.", "a colleague uses the joint cell 0.18 and computes 0.18/0.30 = 0.60 as P(three requests | high latency).");
    model_answer = "They conditioned on three requests instead of on high latency";
    // The corrected key otherwise creates four B answers in this saved ten-question quiz.
    // Swap positions, preserving option text and the learner's semantic response.
    const correct = options.indexOf(model_answer);
    if (correct >= 0 && correct !== 3) [options[correct], options[3]] = [options[3], options[correct]];
    rubric = "The joint cell is 0.18. Given high latency, divide by the high-latency total 0.24: P(three requests | high latency) = 0.18/0.24 = 0.75. The reported 0.60 is 0.18/0.30 = P(high latency | three requests), so it reverses the conditioning. Dividing the same joint cell by the two-request total would give 0.18/0.40 = 0.45, not 0.60. Always match the denominator to the event after the conditioning bar.";
  }
  if (prompt.includes("common firmware bug")) {
    prompt = "Two sensors detect an outage O. The second sensor has P(A2 | A1, O) = P(A2 | O) = 0.9. A shared firmware bug raises its false-positive rate after the first alert: P(A2 | A1, not O) = 0.5, compared with P(A2 | not O) = 0.05. What goes wrong if the second alert is treated as conditionally independent evidence?";
    const index = options.indexOf(model_answer);
    if (index >= 0) options[index] = "It overestimates the second alert's evidential weight: the actual conditional likelihood ratio is 0.9/0.5 = 1.8, not 0.9/0.05 = 18";
    model_answer = options[index];
    rubric = "The diagnostic value of the second alert is its conditional likelihood ratio. The outage likelihood stays 0.9, while the no-outage likelihood rises from 0.05 to 0.5 after the first alert. Its actual ratio is therefore 0.9/0.5 = 1.8. Assuming independence instead uses 0.9/0.05 = 18 and overweights the new evidence by a factor of ten. Retain conditioning on earlier observations when they share a false-alarm cause.";
  }
  const tableProse = /(?:Using the joint table|For the same table|Using the table) \([^\n]+?0\.18\)\),\s*/;
  if (tableProse.test(prompt)) prompt = prompt.replace(tableProse, "") + "\n\n" + latencyTable;
  if (prompt.startsWith("A new table gives probabilities for request count R")) prompt = "What is P(R=1 | L=low)?\n\n| Requests | Low | High |\n|---|---|---|\n| 1 | 0.24 | 0.06 |\n| 2 | 0.14 | 0.56 |";
  return { ...question, prompt, options: JSON.stringify(options), model_answer, rubric };
}

/** Deliberately scoped, repeatable repair of the course covered by the December QA report. */
export function repairConditionalProbability(db: Database.Database, courseId: string, email: string) {
  const course = db.prepare("SELECT c.id FROM courses c JOIN user u ON u.id=c.user_id WHERE c.id=? AND lower(u.email)=lower(?) AND c.topic='Conditional Probability'").get(courseId, email);
  if (!course) throw new Error("The specified account does not own that Conditional Probability course.");
  return db.transaction(() => {
    const changes = { texts: 0, questions: 0, answers: 0, attempts: 0, sessions: 0, schedules: 0 };
    for (const [table, key, where] of [
      ["chapters", "id", "course_id=?"],
      ["chapter_versions", "rowid", "chapter_id IN (SELECT id FROM chapters WHERE course_id=?)"],
      ["chapter_explanations", "id", "chapter_id IN (SELECT id FROM chapters WHERE course_id=?)"],
    ]) {
      for (const row of db.prepare(`SELECT ${key} AS key, content FROM ${table} WHERE ${where}`).all(courseId) as { key: string; content: string | null }[]) {
        if (!row.content) continue;
        const content = correctProbabilityText(row.content);
        if (content !== row.content) { db.prepare(`UPDATE ${table} SET content=? WHERE ${key}=?`).run(content, row.key); changes.texts++; }
      }
    }
    const updates = new Map<string, { before: Question; after: Question }>();
    const affectedAttempts = new Set<string>();
    const affectedTags = new Map<string, string>();
    for (const before of db.prepare("SELECT * FROM questions WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id=?)").all(courseId) as Question[]) {
      const after = correctProbabilityQuestion(before);
      if (JSON.stringify(after) === JSON.stringify(before)) continue;
      db.prepare("UPDATE questions SET prompt=?,options=?,model_answer=?,rubric=? WHERE id=?").run(after.prompt, after.options, after.model_answer, after.rubric, after.id);
      updates.set(before.id, { before, after }); changes.questions++;
      const oldOptions: string[] = JSON.parse(before.options), newOptions: string[] = JSON.parse(after.options);
      for (const answer of db.prepare("SELECT * FROM answers WHERE question_id=?").all(before.id) as { id: string; attempt_id: string; response: string; score: number; feedback: string }[]) {
        const index = oldOptions.indexOf(answer.response), response = newOptions.includes(answer.response) || index < 0 ? answer.response : newOptions[index];
        const score = Number(normalize(response) === normalize(after.model_answer));
        const feedback = score ? "Correct." : `The expected answer is: ${after.model_answer}.\n\n${after.rubric}`;
        if (score !== answer.score || response !== answer.response || feedback !== answer.feedback) {
          db.prepare("UPDATE answers SET response=?,score=?,feedback=? WHERE id=?").run(response, score, feedback, answer.id);
          affectedAttempts.add(answer.attempt_id); changes.answers++;
          affectedTags.set(`${before.chapter_id}:${normalize(before.concept_tag)}`, before.chapter_id);
        }
      }
    }
    for (const id of affectedAttempts) {
      const score = (db.prepare("SELECT avg(score) AS score FROM answers WHERE attempt_id=?").get(id) as { score: number }).score;
      db.prepare("UPDATE attempts SET score=?,passed=? WHERE id=?").run(score, Number(score >= 0.8), id); changes.attempts++;
    }
    // Keep committed replay results consistent and invalidate affected unsubmitted snapshots.
    for (const session of db.prepare("SELECT * FROM assessment_sessions WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id=?)").all(courseId) as { id: string; status: string; snapshot: string; result: string | null }[]) {
      const snapshot = JSON.parse(session.snapshot);
      if (!snapshot.questions.some((q: { id: string }) => updates.has(q.id))) continue;
      if (session.status === "open") { db.prepare("UPDATE assessment_sessions SET status='invalidated' WHERE id=?").run(session.id); changes.sessions++; continue; }
      if (!session.result) continue;
      const result = JSON.parse(session.result);
      for (const answer of result.answers) {
        const update = [...updates.values()].find(update => update.before.prompt === answer.prompt);
        if (!update) continue;
        const { before, after } = update;
        const oldOptions = JSON.parse(before.options), newOptions = JSON.parse(after.options);
        const index = oldOptions.indexOf(answer.response);
        if (index >= 0 && !newOptions.includes(answer.response)) answer.response = newOptions[index];
        answer.prompt = after.prompt; answer.modelAnswer = after.model_answer;
        answer.score = Number(normalize(answer.response) === normalize(after.model_answer));
        answer.feedback = answer.score ? "Correct." : `The expected answer is: ${after.model_answer}.\n\n${after.rubric}`;
        answer.missedConcept = answer.score ? null : after.concept_tag;
      }
      result.score = result.answers.reduce((sum: number, answer: { score: number }) => sum + answer.score, 0) / result.answers.length;
      result.passed = result.score >= 0.8;
      if (result.passed) result.remediation = null;
      db.prepare("UPDATE assessment_sessions SET result=? WHERE id=?").run(JSON.stringify(result), session.id); changes.sessions++;
    }
    for (const [key, chapterId] of affectedTags) {
      const tag = key.slice(chapterId.length + 1);
      for (const schedule of db.prepare("SELECT * FROM concept_review_schedules WHERE chapter_id=? AND normalized_tag=?").all(chapterId, tag) as { id: string; revision: number }[]) {
        let state: ScheduleState | undefined;
        const events = db.prepare("SELECT * FROM study_review_events WHERE schedule_id=? ORDER BY observed_at,id").all(schedule.id) as { id: string; source_kind: "chapter" | "review"; source_event_id: string; outcome: string; local_date: string }[];
        for (const event of events) {
          if (event.source_kind === "chapter" && affectedAttempts.has(event.source_event_id)) {
            const grades = db.prepare("SELECT a.score,q.concept_tag FROM answers a JOIN questions q ON q.id=a.question_id WHERE a.attempt_id=? AND q.chapter_id=?").all(event.source_event_id, chapterId) as { score: number; concept_tag: string }[];
            const own = grades.filter(grade => normalize(grade.concept_tag) === tag);
            if (own.length) event.outcome = own.every(grade => grade.score === 1) ? "correct" : "incorrect";
            db.prepare("UPDATE study_review_events SET outcome=? WHERE id=?").run(event.outcome, event.id);
          }
          state = observeSchedule(state, event.outcome === "correct", event.local_date, event.source_kind);
        }
        if (state) { db.prepare("UPDATE concept_review_schedules SET interval_stage=?,due_date=?,last_observed_date=?,last_miss_date=?,last_outcome=?,revision=revision+1 WHERE id=?").run(state.intervalStage, state.dueDate, state.lastObservedDate, state.lastMissDate, events.at(-1)?.outcome ?? null, schedule.id); changes.schedules++; }
      }
      const misses = (db.prepare("SELECT a.score,q.concept_tag FROM answers a JOIN questions q ON q.id=a.question_id WHERE q.chapter_id=?").all(chapterId) as { score: number; concept_tag: string }[]).filter(answer => normalize(answer.concept_tag) === tag && answer.score < 1).length;
      if (!misses) db.prepare("DELETE FROM review_items WHERE course_id=? AND source_question_id IN (SELECT id FROM questions WHERE chapter_id=? AND lower(trim(concept_tag))=?)").run(courseId, chapterId, tag);
    }
    for (const session of db.prepare("SELECT chapter_id,state FROM socratic_sessions WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id=?)").all(courseId) as { chapter_id: string; state: string }[]) {
      const repair = (value: unknown): unknown => typeof value === "string" ? correctProbabilityText(value) : Array.isArray(value) ? value.map(repair) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, value]) => [key, repair(value)])) : value;
      const state = JSON.stringify(repair(JSON.parse(session.state)));
      if (state !== session.state) db.prepare("UPDATE socratic_sessions SET state=?,revision=revision+1 WHERE chapter_id=?").run(state, session.chapter_id);
    }
    return changes;
  })();
}
