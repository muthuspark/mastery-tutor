import "server-only";
import { notFound } from "next/navigation";
import { requirePageUser } from "./access";
import { normalizeEmail } from "./auth-config";

export function canViewAnalytics(email: string) {
  return normalizeEmail(email) === "muthu@jovis.ai";
}

export async function requireAnalyticsUser() {
  const user = await requirePageUser();
  if (!canViewAnalytics(user.email)) notFound();
  return user;
}
