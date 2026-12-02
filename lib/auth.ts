import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { db } from "./db";
import * as schema from "./db/schema";
import { authConfig } from "./auth-config";
import { sendLoginCode } from "./mailtrap";

function createAuth() {
  return betterAuth({
    ...authConfig(),
    appName: "Newton",
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: { enabled: false },
    // Keep the database session and persistent browser cookie valid for one year.
    session: { expiresIn: 365 * 24 * 60 * 60, disableSessionRefresh: true, cookieCache: { enabled: false } },
    // The public handler applies atomic persistent limits to every exposed auth operation.
    rateLimit: { enabled: false },
    logger: { disabled: true },
    plugins: [emailOTP({
      otpLength: 6, expiresIn: 300, allowedAttempts: 3, storeOTP: "hashed", resendStrategy: "rotate",
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "sign-in") throw new APIError("FORBIDDEN", { message: "Only sign-in codes are supported." });
        await sendLoginCode(email, otp);
      },
    })],
  });
}
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() { return instance ??= createAuth(); }
