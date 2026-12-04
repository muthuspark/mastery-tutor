import { defineConfig } from "@playwright/test";
import path from "node:path";
import login from "./playwright.login.config";

const baseURL = "http://localhost:3104";
export default defineConfig({
  ...login,
  testMatch: "analytics.analytics.ts",
  webServer: {
    ...login.webServer,
    command:
      "npx tsx test/prepare-analytics-e2e.ts && npx next dev --hostname 127.0.0.1 --port 3104",
    url: `${baseURL}/login`,
    env: {
      ...(login.webServer as { env: Record<string, string> }).env,
      NEXT_DIST_DIR: ".next-e2e",
      DATABASE_URL: "file:./data/analytics-e2e.db",
      BETTER_AUTH_URL: baseURL,
      LOGIN_TEST_OUTBOX: path.resolve("data/analytics-e2e-outbox.jsonl"),
    },
  },
  use: { ...login.use, baseURL, storageState: { cookies: [], origins: [] } },
});
