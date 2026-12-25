/**
 * "Getting started" as it read until plans/176-two-steps-to-start.md: six lines. Kept ONLY for copies of the phone
 * app that were installed before then. Such a copy draws one button for each step by the step's own name
 * ("identity", "payouts", …), so it cannot draw the two steps of today; it is answered with the six it knows, and
 * still works. English, as those copies' own words were: nothing here is handed out for translating.
 *
 * The website, and every copy of the app since plans/176, read the two steps (`startPlan`,
 * src/lib/home/hosting-frame-words.ts). When no copy from before is in use any more, this file goes.
 *
 * Plain words with no database.
 */
import type { StartFacts } from "@/lib/home/hosting-frame-words";

export type SixStepKey = "profile" | "account" | "approval" | "identity" | "payouts" | "calendar";
export type SixStep = { key: SixStepKey; done: boolean; text: string; note?: string };

/**
 * The line above the six. Not the old one ("People can ask you for a call once these steps are done."): people can
 * ask her before the ID check and her payouts now (plans/176, part 2), and she needs the two to accept.
 */
export const sixStepsIntro = (paid: boolean): string => (paid ? "You need the ID check and your payouts to accept a call." : "You need the ID check to accept a call.");

export function sixSteps(facts: StartFacts): SixStep[] {
  const has = facts.status !== null;
  const approvalNote = !has
    ? "This happens by itself after steps 1 and 2."
    : facts.status === "pending"
      ? facts.underage
        ? "Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong."
        : facts.proven
          ? facts.paused
            ? "Step 2 is done. Your page goes live when your account is no longer paused."
            : "Step 2 is done. If your page is not live in a few minutes, contact support."
          : "It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2)."
      : facts.status === "declined"
        ? "Your page was not approved. Contact support if you think this is a mistake."
        : facts.status === "suspended"
          ? "Your page is suspended. Contact support if you think this is a mistake."
          : undefined;
  return [
    { key: "profile", done: has, text: "Fill in your profile." },
    { key: "account", done: facts.proven, text: "Prove one Instagram, TikTok or YouTube account.", ...(has ? {} : { note: "You can do this once your profile is sent (step 1)." }) },
    { key: "approval", done: facts.status === "approved", text: "Your page goes live.", ...(approvalNote === undefined ? {} : { note: approvalNote }) },
    { key: "identity", done: facts.identityPassed, text: "Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.", note: "You can do it now, so you can accept your first request right away." },
    ...(facts.paid ? [{ key: "payouts" as const, done: facts.payoutsReady, text: "Set up payouts, so you can be paid for calls." }] : []),
    { key: "calendar", done: facts.hasHours, text: "Set up your calendar: your time zone, the call lengths you offer, and your hours." },
  ];
}
