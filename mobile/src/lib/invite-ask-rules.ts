/**
 * What "Invite Sam to my membership" asks before anything is sent (plans/195-invite-with-a-message.md), as the server
 * sends it with the button: read as it is or not at all (null). With none, the button invites at once, as it did
 * before. Plain logic with no phone in it, so it can be tested on its own.
 */
import type { AppInviteAsk } from "../../../src/lib/app-door/types";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

export function inviteAskOf(value: unknown): AppInviteAsk | null {
  if (!isThing(value)) return null;
  const { title, what, hint, yes, notNow, max } = value;
  if (!said(title) || !said(what) || !said(hint) || !said(yes) || !said(notNow)) return null;
  if (typeof max !== "number" || !Number.isInteger(max) || max <= 0 || max > 2000) return null;
  return { title, what, hint, yes, notNow, max };
}
