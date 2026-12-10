import Database from "better-sqlite3";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { migrateSavedLessonMath } from "./markdown-migration";

it("backs up and migrates saved lesson math idempotently without touching prices or assessment records", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "currency-migration-"));
  const filename = path.join(directory, "tutor.db");
  const db = new Database(filename);
  try {
    db.exec("CREATE TABLE chapters (content TEXT, pretest TEXT, summary TEXT, status TEXT); CREATE TABLE chapter_versions (content TEXT, pretest TEXT, summary TEXT); CREATE TABLE chapter_explanations (content TEXT); CREATE TABLE attempts (score REAL); CREATE TABLE assessment_sessions (snapshot TEXT);");
    db.prepare("INSERT INTO chapters VALUES (?, ?, ?, ?)").run('Pay $200 a month versus $50; use $P(A)$.', 'Find $x^2$.', 'Cost $20 and $30.', 'passed');
    db.prepare("INSERT INTO chapter_versions VALUES (?, NULL, NULL)").run('Energy $E=mc^2$.');
    db.prepare("INSERT INTO chapter_explanations VALUES (?)").run('Code `$x$` and equation $x$.');
    db.prepare("INSERT INTO attempts VALUES (?)").run(0.9);
    db.prepare("INSERT INTO assessment_sessions VALUES (?)").run('{"options":["$x$"],"answer":"$x$"}');
    expect(await migrateSavedLessonMath(db, filename)).toBe(4);
    expect(db.prepare("SELECT * FROM chapters").get()).toEqual({ content: 'Pay $200 a month versus $50; use $$P(A)$$.', pretest: 'Find $$x^2$$.', summary: 'Cost $20 and $30.', status: 'passed' });
    expect(db.prepare("SELECT * FROM chapter_explanations").get()).toEqual({ content: 'Code `$x$` and equation $$x$$.' });
    expect(db.prepare("SELECT * FROM attempts").get()).toEqual({ score: 0.9 });
    expect(db.prepare("SELECT * FROM assessment_sessions").get()).toEqual({ snapshot: '{"options":["$x$"],"answer":"$x$"}' });
    expect(await migrateSavedLessonMath(db, filename)).toBe(0);
    const backups = readdirSync(directory).filter(name => name.endsWith('.bak'));
    expect(backups).toHaveLength(1);
    const backup = new Database(path.join(directory, backups[0]), { readonly: true });
    expect((backup.prepare("SELECT content FROM chapters").get() as { content: string }).content).toContain('$P(A)$');
    backup.close();
  } finally { db.close(); rmSync(directory, { recursive: true, force: true }); }
});
