/**
 * Which part of the app a person is in, from what the server said on opening
 * (plans/45-phone-apps/03-signing-in.md). Plain logic, tested on its own.
 */
import type { AppSignUpStep, AppStart, AppWelcome, AppZoneChoice } from "../../../src/lib/app-door/types";

export type Where =
  /** Nobody is signed in: the first screens (sign in, create account). */
  | "front"
  /** Signed in, but "18 or older and terms" is still to do. */
  | "welcome"
  /** Signed in, with nothing in the way. */
  | "home";

export function whereFor(start: AppStart): Where {
  if (!start.me) return "front";
  return start.me.next === "welcome" ? "welcome" : "home";
}

/** The first screen for someone not signed in: "check your email" if this phone remembers that step, else the first opening. */
export function frontStart(rememberedEmail: string | null): "check-email" | "first" {
  return rememberedEmail ? "check-email" : "first";
}

/** Whether an answer really is what the "18 and terms" step shows, with every part the screen reads. */
/**
 * Whether the server's answer is what the sign-up form shows above and on its button (plans/112-sign-up-on-one-page.md):
 * the tick's words, the sentence, the button's words, and at least one document with its version. Anything less
 * and the form is shown without them, and the welcome step asks after the email address is confirmed, as before.
 */
export function isSignUpStep(data: unknown): data is AppSignUpStep {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return false;
  const step = data as Record<string, unknown>;
  if (![step.adult, step.sentence, step.button].every((one) => typeof one === "string" && one !== "")) return false;
  return Array.isArray(step.agreements) && step.agreements.length > 0 && step.agreements.every(isAgreement);
}

export function isWelcome(data: unknown): data is AppWelcome {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return false;
  const step = data as Record<string, unknown>;
  if (typeof step.done !== "boolean" || typeof step.returning !== "boolean") return false;
  // The step's own words, from the server (plans/91), and whether the tick "18 or older" is asked for.
  if (typeof step.adult !== "boolean" || ![step.title, step.words, step.sentence, step.button].every((one) => typeof one === "string" && one !== "")) return false;
  // The documents the step accepts, each with the version shown: without them the step could not say what was agreed to.
  return Array.isArray(step.agreements) && step.agreements.every(isAgreement);
}

function isAgreement(data: unknown): boolean {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return false;
  const one = data as Record<string, unknown>;
  return typeof one.name === "string" && typeof one.title === "string" && typeof one.version === "string" && typeof one.href === "string";
}

/** Whether a short list of time zones is whole: lines of a zone and its words, with no zone twice. An empty list is whole. */
export function isZoneChoices(data: unknown): data is AppZoneChoice[] {
  if (!Array.isArray(data)) return false;
  const whole = data.every((one) => one !== null && typeof one === "object" && typeof one.zone === "string" && one.zone !== "" && typeof one.name === "string" && one.name !== "");
  return whole && new Set(data.map((one) => one.zone)).size === data.length;
}

/** The words a zone is shown by: its line of the short list where it has one, otherwise its own name. */
export function zoneShown(zone: string, common: readonly AppZoneChoice[] = []): string {
  return common.find((one) => one.zone === zone)?.name ?? zone.replace(/_/g, " ");
}

/** The zones that match what was typed, at most `limit`: "lon" finds "Europe/London". */
export function zonesMatching(typed: string, accepted: readonly string[], limit = 20): string[] {
  const wanted = typed.trim().toLowerCase().replace(/\s+/g, "_");
  if (!wanted) return [];
  return accepted.filter((zone) => zone.toLowerCase().includes(wanted)).slice(0, limit);
}
