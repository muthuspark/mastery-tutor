import type Database from "better-sqlite3";
import { chmodSync } from "node:fs";
import { normalizeLegacyMath } from "../markdown-math";

// Only presentation fields are migrated. Assessment keys, options, responses,
// snapshots, scores and progress remain immutable; their reader handles legacy math.
const lessonFields = [
  { table: "chapters", columns: ["content", "pretest", "summary"] },
  { table: "chapter_versions", columns: ["content", "pretest", "summary"] },
  { table: "chapter_explanations", columns: ["content"] },
];

export async function migrateSavedLessonMath(sqlite: Database.Database, filename: string) {
  const changes: { table: string; column: string; rowid: number; before: string; after: string }[] = [];
  for (const { table, columns } of lessonFields) {
    for (const column of columns) {
      const rows = sqlite.prepare('SELECT rowid AS rowid, "' + column + '" AS value FROM "' + table + '" WHERE instr("' + column + '", \'$\') > 0').all() as { rowid: number; value: string }[];
      for (const row of rows) {
        const after = normalizeLegacyMath(row.value);
        if (after !== row.value) changes.push({ table, column, rowid: row.rowid, before: row.value, after });
      }
    }
  }
  if (!changes.length) return 0;
  const backup = filename + ".before-math-delimiters-" + Date.now() + ".bak";
  await sqlite.backup(backup);
  chmodSync(backup, 0o600);
  const updated = sqlite.transaction(() => {
    let count = 0;
    for (const { table, column, rowid, before, after } of changes) {
      // A concurrent writer wins; never replace newer content with our earlier read.
      count += sqlite.prepare('UPDATE "' + table + '" SET "' + column + '" = ? WHERE rowid = ? AND "' + column + '" = ?').run(after, rowid, before).changes;
    }
    return count;
  }).immediate();
  console.log("Math delimiter migration: " + updated + " lesson fields updated. Backup: " + backup);
  return updated;
}
