import Database from "better-sqlite3";
import { expect, it } from "vitest";
import { correctProbabilityQuestion, correctProbabilityText, repairConditionalProbability } from "./conditional-probability";

const wrong = "They divided by the row total for two requests instead of the high-latency column total of 0.24";
const right = "They conditioned on three requests instead of on high latency";
const question = { id: "q", chapter_id: "h", prompt: "Using the joint table (cells: (1 requests: low 0.20, medium 0.08, high 0.02), (2 requests: 0.12, 0.24, 0.04), (3 requests: 0.03, 0.09, 0.18)), a colleague computes P(three requests | high latency) = 0.60. What went wrong?", options: JSON.stringify([wrong, right, "Wrong margin", "Omitted cells"]), model_answer: wrong, rubric: "The reported 0.60 equals 0.24/0.40", concept_tag: "Direction" };

it("uses the actual joint cell to diagnose reversed conditioning and formats the table", () => {
  expect(0.18 / 0.30).toBe(0.60);
  expect(0.18 / 0.24).toBe(0.75);
  expect(0.18 / 0.40).toBeCloseTo(0.45);
  const fixed = correctProbabilityQuestion(question);
  expect(fixed.model_answer).toBe(right);
  expect(fixed.rubric).toContain("0.18/0.30");
  expect(fixed.prompt).toContain("\n\n| Requests | Low | Medium | High | Total |");
  expect(fixed.prompt).not.toContain("(cells:");
  expect(correctProbabilityQuestion(fixed)).toEqual(fixed);
});

it("repairs the router arithmetic, complement claim and display math without corrupting delimiters", () => {
  const fixed = correctProbabilityText("$$p\\approx0.000204.$$\nIndependence of *events* does not imply independence for their **complements**");
  expect(fixed).toBe("$$\np=0.\n$$\nIndependence of *events* does imply independence for their **complements**");
  expect(correctProbabilityText(fixed)).toBe(fixed);
});

it("repairs saved grades, replay results and false review evidence atomically and only once", () => {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE user(id TEXT,email TEXT); CREATE TABLE courses(id TEXT,user_id TEXT,topic TEXT);
    CREATE TABLE chapters(id TEXT,course_id TEXT,content TEXT);
    CREATE TABLE chapter_versions(chapter_id TEXT,content TEXT); CREATE TABLE chapter_explanations(id TEXT,chapter_id TEXT,content TEXT);
    CREATE TABLE questions(id TEXT,chapter_id TEXT,prompt TEXT,options TEXT,model_answer TEXT,rubric TEXT,concept_tag TEXT);
    CREATE TABLE answers(id TEXT,attempt_id TEXT,question_id TEXT,response TEXT,score REAL,feedback TEXT);
    CREATE TABLE attempts(id TEXT,score REAL,passed INTEGER);
    CREATE TABLE assessment_sessions(id TEXT,chapter_id TEXT,status TEXT,snapshot TEXT,result TEXT);
    CREATE TABLE concept_review_schedules(id TEXT,chapter_id TEXT,normalized_tag TEXT,revision INTEGER,interval_stage INTEGER,due_date TEXT,last_observed_date TEXT,last_miss_date TEXT,last_outcome TEXT);
    CREATE TABLE study_review_events(id TEXT,schedule_id TEXT,source_kind TEXT,source_event_id TEXT,outcome TEXT,local_date TEXT,observed_at INTEGER);
    CREATE TABLE review_items(course_id TEXT,source_question_id TEXT);
    CREATE TABLE socratic_sessions(chapter_id TEXT,state TEXT,revision INTEGER);
    INSERT INTO user VALUES('u','learner@example.com'); INSERT INTO courses VALUES('c','u','Conditional Probability');
    INSERT INTO chapters VALUES('h','c','Accepted lesson'); INSERT INTO attempts VALUES('a',0,0);
    INSERT INTO concept_review_schedules VALUES('s','h','direction',1,0,'2026-12-10','2026-12-09','2026-12-09','incorrect');
    INSERT INTO study_review_events VALUES('e','s','chapter','a','incorrect','2026-12-09',1);
    INSERT INTO review_items VALUES('c','q');
  `);
  db.prepare("INSERT INTO questions VALUES(@id,@chapter_id,@prompt,@options,@model_answer,@rubric,@concept_tag)").run(question);
  db.prepare("INSERT INTO answers VALUES('ans','a','q',?,0,'Wrong')").run(right);
  const result = { score: 0, passed: false, remediation: "Review", answers: [{ prompt: question.prompt, response: right, modelAnswer: wrong, score: 0, feedback: "Wrong", missedConcept: "Direction" }] };
  const snapshot = JSON.stringify({ questions: [question] });
  db.prepare("INSERT INTO assessment_sessions VALUES('done','h','consumed',?,?)").run(snapshot, JSON.stringify(result));
  db.prepare("INSERT INTO assessment_sessions VALUES('open','h','open',?,NULL)").run(snapshot);
  expect(() => repairConditionalProbability(db, "c", "someone-else@example.com")).toThrow("does not own");
  const changes = repairConditionalProbability(db, "c", "learner@example.com");
  expect(changes.answers).toBe(1);
  expect(db.prepare("SELECT score,passed FROM attempts").get()).toEqual({ score: 1, passed: 1 });
  const saved = JSON.parse((db.prepare("SELECT result FROM assessment_sessions WHERE id='done'").get() as { result: string }).result);
  expect(saved.score).toBe(1); expect(saved.answers[0].missedConcept).toBeNull();
  expect(db.prepare("SELECT status FROM assessment_sessions WHERE id='open'").get()).toEqual({ status: "invalidated" });
  expect(db.prepare("SELECT last_outcome,last_miss_date FROM concept_review_schedules").get()).toEqual({ last_outcome: "correct", last_miss_date: null });
  expect(db.prepare("SELECT * FROM review_items").all()).toEqual([]);
  expect(Object.values(repairConditionalProbability(db, "c", "learner@example.com")).every(count => count === 0)).toBe(true);
  db.close();
});
