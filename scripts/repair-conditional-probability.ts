import "dotenv/config";
import Database from "better-sqlite3";
import path from "node:path";
import { repairConditionalProbability } from "../lib/repairs/conditional-probability";

async function main() {
const args = process.argv.slice(2);
const option = (name: string) => args[args.indexOf(name) + 1];
if (!args.includes("--course") || !args.includes("--email")) throw new Error("Usage: tsx scripts/repair-conditional-probability.ts --course ID --email OWNER [--apply]");
const filename = path.resolve(process.env.DATABASE_URL?.replace(/^file:/, "") ?? "data/tutor.db");
const db = new Database(filename);
db.pragma("foreign_keys = ON");
if (args.includes("--apply")) {
  const backup = `${filename}.qa-repair-${Date.now()}.bak`;
  await db.backup(backup);
  console.log("Backup:", backup);
  console.log(repairConditionalProbability(db, option("--course"), option("--email")));
} else {
  db.exec("BEGIN IMMEDIATE");
  try { console.log("Dry run:", repairConditionalProbability(db, option("--course"), option("--email"))); }
  finally { db.exec("ROLLBACK"); }
}
db.close();
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
