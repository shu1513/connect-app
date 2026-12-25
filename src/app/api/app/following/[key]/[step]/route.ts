import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { followedByKey, followingFor, readChoices } from "@/lib/app-door/people";
import { switchesForApps } from "@/lib/app-door/start";
import { saveChoices } from "@/lib/follows/emails";
import { FollowError, unfollow } from "@/lib/follows/follows";
import { languageToldBy } from "@/lib/language-kept";
import { words } from "@/words/areas";

/**
 * The two steps of the list "Hosts I follow", from the phone app
 * (plans/45-phone-apps/17-contacts-and-following.md), on the very functions the website's page
 * uses:
 *
 *   POST /api/app/following/[key]/unfollow   {}                                stop following her
 *   POST /api/app/following/[key]/choices    { tellOnline?, hours? }           the email about "available now", and its hours
 *
 * `key` is the mark the list sent for the host, so a host whose page is hidden, and whose page
 * name the app is therefore never sent, can still be taken off the list. Who follows comes from
 * the sign-in. Both are for a paused person too, who can stop following and switch an email off
 * (not on: that is decided where the choice is saved), as on the website.
 *
 * The choice about emails for diary posts is not among what is read (readChoices), so a "Save"
 * here never touches it. Unfollowing ends every choice about that host, as it does on the website.
 *
 * Each answers with the list read again and the website's sentence for what was done, in the language the app
 * asked in; a refusal too (plans/171, piece 2f).
 */
export async function POST(request: Request, context: { params: Promise<{ key: string; step: string }> }) {
  const { key, step } = await context.params;
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const said = words(asked.language, "following");
  if (step !== "unfollow" && step !== "choices") return refuse("not_found", undefined, undefined, asked.language);
  const me = asked.person!;
  const now = new Date();
  const hostId = await followedByKey(me.id, key, now);
  if (!hostId) return refuse("not_found", undefined, undefined, asked.language);
  const listWith = async (done: string | null) => answer(await followingFor(me, switchesForApps(asked.switches), new Date(), done, asked.language, languageToldBy(request.headers).tags[0] ?? null));

  if (step === "unfollow") {
    try {
      await unfollow({ followerId: me.id, hostId, now });
    } catch (error) {
      console.error("[follows] could not unfollow from the app's list", error);
      return refuse("not_valid", said.wentWrong, undefined, asked.language);
    }
    return listWith(null);
  }

  const choice = readChoices(await request.json().catch(() => null), asked.language);
  if ("problem" in choice) return refuse("not_valid", choice.problem ?? undefined, undefined, asked.language);
  try {
    await saveChoices({ followerId: me.id, hostId, ...choice.given, now });
  } catch (error) {
    if (!(error instanceof FollowError)) console.error("[follows] could not save the choice of emails from the app's list", error);
    return error instanceof FollowError ? refuseWith("not_valid", error, asked.language) : refuse("not_valid", said.wentWrong, undefined, asked.language);
  }
  return listWith(said.choicesSaved);
}
