import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { ACCOUNT_NAME_MOST, hasProfile } from "@/lib/app-door/hosting";
import type { AppHostingDone } from "@/lib/app-door/types";
import { isAutomatic } from "@/lib/profiles/bio-check";
import { ACCOUNT_WORDS, accountAdded, HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { addSocialName, ProfileError, USE_TIKTOK_SIGN_IN, USE_YOUTUBE_SIGN_IN } from "@/lib/profiles/profiles";

/**
 * A host adds a social media account by typing its name, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, second piece): the website's form "Add", on the
 * same function.
 *
 *   POST /api/app/hosting/accounts   { network, name }
 *
 * For an account that is not paused, and only for someone with a host profile (the website shows
 * this form to nobody else). The name is checked as typed, as the website's field checks it. Where
 * the server sends a TikTok account to its button "Connect your TikTok", the app, which has no
 * such button yet, says where that is done.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof sent.network !== "string" || typeof sent.name !== "string" || sent.name === "" || sent.name.length > ACCOUNT_NAME_MOST) return refuse("not_valid", ACCOUNT_WORDS.nameAsTyped);
  if (!(await hasProfile(me.id))) return refuse("not_valid", ACCOUNT_WORDS.needsProfile);
  try {
    await addSocialName(me.id, sent.network, sent.name);
  } catch (error) {
    if (error instanceof ProfileError) return refuse("not_valid", error.message === USE_TIKTOK_SIGN_IN ? ACCOUNT_WORDS.tiktokOnWebsite : error.message === USE_YOUTUBE_SIGN_IN ? ACCOUNT_WORDS.youtubeOnWebsite : error.message);
    console.error("[app hosting] adding an account failed", error instanceof Error ? error.message : error);
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
  return answer({ said: accountAdded(sent.network, isAutomatic(sent.network)) } satisfies AppHostingDone);
}
