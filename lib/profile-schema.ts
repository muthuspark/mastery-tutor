import { z } from "zod";
import { PROFILE_MAX_LENGTH } from "./profile-limits";

export { PROFILE_MAX_LENGTH } from "./profile-limits";
export const profileSchema = z.object({
  aboutMe: z.string().max(PROFILE_MAX_LENGTH).trim(),
}).strict();
