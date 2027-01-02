import { saveCalendarEmails, saveDetails, saveReminders } from "@/lib/account/account-steps";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone } from "@/lib/app-door/types";
import { unblock } from "@/lib/safety/blocks";
import { words } from "@/words/areas";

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
  // Every sentence of these steps in the asker's language (plans/171, piece 1c).
  const said = words(asked.language, "account");
  const no = (code: "not_found" | "not_valid", message?: string) => refuse(code, message, undefined, asked.language);
  if (step !== "details" && step !== "reminders" && step !== "calendar" && step !== "unblock") return no("not_found");
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const done = (sentence: string) => answer({ said: sentence } satisfies AppAccountDone);
  try {
    if (step === "details") {
      if (typeof sent.name !== "string") return no("not_valid", said.nameWrong);
      if (typeof sent.timeZone !== "string") return no("not_valid", said.zoneWrong);
      const outcome = await saveDetails(me.id, { name: sent.name, timeZone: sent.timeZone });
      if (outcome === "name") return no("not_valid", said.nameWrong);
      // A host's display name with an "@" in it: her page's rule, said as her host profile says it.
      if (outcome === "at") return no("not_valid", words(asked.language, "host-profile-refusals").nameNoAt);
      if (outcome === "zone") return no("not_valid", said.zoneWrong);
      // (An account closed a moment ago: nothing was saved, and the next thing the app asks signs it out.)
      if (outcome === "closed") return no("not_valid");
      return done(said.saved);
    }
    if (step === "reminders") {
      if (typeof sent.on !== "boolean") return no("not_valid");
      await saveReminders(me.id, sent.on);
      return done(said.remindersSaved);
    }
    if (step === "calendar") {
      if (typeof sent.on !== "boolean") return no("not_valid");
      await saveCalendarEmails(me.id, sent.on);
      return done(said.remindersSaved);
    }
    if (typeof sent.id !== "string" || sent.id === "") return no("not_valid");
    await unblock(me.id, sent.id);
    return done(said.unblocked);
  } catch (error) {
    console.error("[app account] a step failed", error instanceof Error ? error.name : "error");
    return no("not_valid");
  }
}
