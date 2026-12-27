/**
 * The three large steps of starting out, in a reader's language (plans/180-three-large-steps.md): the rule is
 * `threeSteps` in src/lib/home/hosting-frame-words.ts; this file reads the three areas their names come from.
 *
 * For the server only.
 */
import { threeReadings, threeSteps, type StartKey, type ThreeReading } from "@/lib/home/hosting-frame-words";
import type { Language } from "@/lib/home/languages";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { words } from "@/words/areas";

/**
 * `plan`: the two steps of "Getting started" as planned; null for someone who is still making her account.
 * `payouts`: false for a host who needs no payout account (her price is zero): her third step is the ID check alone.
 */
export function threeStepsSaid(language: Language, plan: ReadonlyArray<{ key: StartKey; done: boolean }> | null, payouts = true): ThreeReading[] {
  const said = words(language, "hosting").three;
  const names = { account: words(language, "sign-in").signUpTitle, page: said.page, accept: payouts ? said.accept : idCheckTitle(language) };
  return threeReadings(threeSteps(plan), names, said, language);
}
