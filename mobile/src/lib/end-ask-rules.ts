/**
 * The box for a few words to the member in the question before "End membership"
 * (plans/196-a-message-when-she-ends-a-membership.md), as the server sends it with that question: read as it is or
 * not at all (null). With none (a server from before it), the question is asked in the little box as it always was,
 * and the membership ends without a message. Plain logic with no phone in it, so it can be tested on its own.
 */
import type { AppSure } from "../../../src/lib/app-door/types";
import { TOO_SOON_MS } from "./ask-box-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

export function endMessageBoxOf(sure: AppSure | null | undefined): { hint: string; max: number } | null {
  const box: unknown = sure?.message;
  if (!isThing(box)) return null;
  const { hint, max } = box;
  if (typeof hint !== "string" || hint.trim() === "") return null;
  if (typeof max !== "number" || !Number.isInteger(max) || max <= 0 || max > 2000) return null;
  return { hint, max };
}

/**
 * Whether a press on the question's own "End membership" counts. The question opens where the red button was
 * pressed: a press in its first moments is the second press of a double press, not a "yes" (as in the little box,
 * ./ask-box-rules.ts).
 */
export function endPressCounts(openedAt: number, now: number): boolean {
  return openedAt > 0 && now - openedAt >= TOO_SOON_MS;
}
