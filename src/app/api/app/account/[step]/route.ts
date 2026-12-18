import { saveCalendarEmails, saveDetails, saveReminders } from "@/lib/account/account-steps";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone } from "@/lib/app-door/types";
import { unblock } from "@/lib/safety/blocks";

/**
 * The steps of the Account screen (plans/45-phone-apps/18-the-account-page.md), on the very
 * functions the website's forms call:
 *
 *   POST /api/app/account/details     { name, timeZone }
 *   POST /api/app/account/reminders   { on: true | false }
 *   POST /api/app/account/calendar    { on: true | false }   "Email me calendar invitations for my calls" (plans/145, part 1)
 *   POST /api/app/account/unblock     { id }
 *
 * For whoever is signed in, a paused account too: the website's forms let a paused person save
 * their details, their reminders and their calendar invitations, and unblock someone. Whose account is changed is decided by
 * the sign-in alone. A value of the wrong kind is refused, never read as empty: a malformed
 * request must not rename anyone or switch anything. A step that was done answers with the
 * sentence the website shows after it.
 *
 * "Unblock" takes the blocked person's account id, as the website's form does. It removes only the
 * block that the signed-in person made of that id: someone else sending the same id touches
 * nothing of theirs. Like the website, it answers the same whether or not there was such a block.
 *
 * There is no step for the emails about hosts a person follows: that switch also rules emails
 * about a diary, so it stays on the website. (A new password is asked of the login tool directly,
 * as the website's form does.)
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  if (step !== "details" && step !== "reminders" && step !== "calendar" && step !== "unblock") return refuse("not_found");
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const done = (said: string) => answer({ said } satisfies AppAccountDone);
  try {
    if (step === "details") {
      if (typeof sent.name !== "string") return refuse("not_valid", ACCOUNT_WORDS.nameWrong);
      if (typeof sent.timeZone !== "string") return refuse("not_valid", ACCOUNT_WORDS.zoneWrong);
      const outcome = await saveDetails(me.id, { name: sent.name, timeZone: sent.timeZone });
      if (outcome === "name") return refuse("not_valid", ACCOUNT_WORDS.nameWrong);
      if (outcome === "zone") return refuse("not_valid", ACCOUNT_WORDS.zoneWrong);
      return done(ACCOUNT_WORDS.saved);
    }
    if (step === "reminders") {
      if (typeof sent.on !== "boolean") return refuse("not_valid");
      await saveReminders(me.id, sent.on);
      return done(ACCOUNT_WORDS.remindersSaved);
    }
    if (step === "calendar") {
      if (typeof sent.on !== "boolean") return refuse("not_valid");
      await saveCalendarEmails(me.id, sent.on);
      return done(ACCOUNT_WORDS.remindersSaved);
    }
    if (typeof sent.id !== "string" || sent.id === "") return refuse("not_valid");
    await unblock(me.id, sent.id);
    return done(ACCOUNT_WORDS.unblocked);
  } catch (error) {
    console.error("[app account] a step failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid");
  }
}
