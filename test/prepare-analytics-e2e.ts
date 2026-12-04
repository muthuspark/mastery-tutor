import { mkdirSync, rmSync } from "node:fs";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

mkdirSync("data", { recursive: true });
for (const suffix of ["", "-wal", "-shm"])
  rmSync(`data/analytics-e2e.db${suffix}`, { force: true });
rmSync("data/analytics-e2e-outbox.jsonl", { force: true });
const sqlite = new Database("data/analytics-e2e.db");
migrate(drizzle(sqlite), { migrationsFolder: "./drizzle" });
const now = Date.now();
const addUser = sqlite.prepare(
  "INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
);
addUser.run("muthu", "Muthu", "muthu@jovis.ai", now - 20 * 86_400_000, now);
addUser.run("owner", "Owner", "owner@example.com", now - 20 * 86_400_000, now);
for (let i = 0; i < 26; i++)
  addUser.run(
    `learner-${i}`,
    `Learner ${i}`,
    `learner-${i}@example.com`,
    now - (i + 1) * 86_400_000,
    now,
  );
sqlite
  .prepare(
    "INSERT INTO courses (id, user_id, topic, created_at) VALUES ('analytics-course', 'learner-0', 'Recorded learning', ?)",
  )
  .run(now - 86_400_000);
for (let i = 0; i < 6; i++) {
  sqlite
    .prepare(
      "INSERT INTO courses (id, user_id, topic, created_at) VALUES (?, 'muthu', ?, ?)",
    )
    .run(`legacy-${i}`, `Historical course ${i}`, now - (60 + i) * 86_400_000);
}
sqlite.close();
