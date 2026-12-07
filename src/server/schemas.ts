import { z } from "zod";
import { identitySchema } from "@/content/identity";

// Shapes only: the engine re-validates every rule against the authoritative state.
const id = z.string().min(1).max(64);
const key = z.string().regex(/^[a-z0-9_]{1,48}$/);
const routine = z.enum(["balanced", "focused", "social", "rest"]);

export const actionInputSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("activity"), key, targetId: id.optional() }),
  z.object({ type: z.literal("travel"), to: key }),
  z.object({ type: z.literal("interact"), npcId: id, interaction: z.enum(["introduce", "chat", "coffee", "study_together", "advice", "deep_talk", "ask_out", "date", "apologise"]) }),
  z.object({ type: z.literal("message"), npcId: id, intent: z.enum(["check_in", "invite", "congratulate"]) }),
  z.object({ type: z.literal("choose"), eventId: id, choiceKey: key }),
  z.object({ type: z.literal("end_day") }),
  z.object({ type: z.literal("skip"), span: z.enum(["week", "term"]), routine }),
  z.object({ type: z.literal("register"), courseKeys: z.array(key).min(1).max(6) }),
  z.object({ type: z.literal("declare_major"), majorKey: key }),
  z.object({ type: z.literal("club"), clubKey: key, join: z.boolean() }),
  z.object({ type: z.literal("apply"), positionKey: key }),
  z.object({ type: z.literal("work"), careerId: id, focus: key, overtime: z.boolean().optional() }),
  z.object({ type: z.literal("personal_day"), careerId: id }),
  z.object({ type: z.literal("quit"), careerId: id }),
  z.object({ type: z.literal("transfer"), from: z.enum(["checking", "savings"]), amountCents: z.number().int().positive().max(100_000_000) }),
  z.object({ type: z.literal("react"), postId: id }),
  z.object({ type: z.literal("share"), storyId: id }),
  z.object({ type: z.literal("goal"), goalKey: key, adopt: z.boolean() }),
  z.object({ type: z.literal("read_messages"), npcId: id }),
  z.object({ type: z.literal("direction"), direction: key }),
]);

const name = z
  .string()
  .trim()
  .min(1, "Required")
  .max(24, "Keep it under 25 characters")
  .regex(/^[\p{L}][\p{L}' -]*$/u, "Letters, spaces, apostrophes and hyphens only");

const tendency = z.number().int().min(-2).max(2);

export const newLifeSchema = z.object({
  firstName: name,
  lastName: name,
  pronouns: z.enum(["he", "she", "they"]),
  background: key,
  interests: z.array(key).max(3, "Pick up to three"),
  tendencies: z.object({ openness: tendency, conscientiousness: tendency, extraversion: tendency, agreeableness: tendency, resilience: tendency }).partial(),
  intendedMajor: key.nullable(),
  goals: z.array(key).max(2),
  university: z.object({ seed: z.uuid(), type: z.enum(["public", "private", "tech"]) }),
  childhood: z.object({ age7: key, age13: key, age16: key, summer: key }, { error: "Answer all four moments." }).optional(),
  direction: key.nullable().optional(),
  identity: identitySchema,
});

export type NewLifeForm = z.infer<typeof newLifeSchema>;

export const credentialsSchema = z.object({
  email: z.email("Enter a valid email").max(254),
  password: z.string().min(8, "At least 8 characters").max(72),
});
