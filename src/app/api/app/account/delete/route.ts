import { deleteAccountFor, deleteAccountPress } from "@/lib/app-door/delete-account";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { signInFrom } from "@/lib/app-door/rules";
import type { AppDeleteAccount, AppDeleteDone } from "@/lib/app-door/types";
import { DELETE_WORDS } from "@/lib/profiles/delete-words";

/**
 * Deleting one's own account, for the phone app (plans/45-phone-apps/19-deleting-your-account.md):
 *
 *   GET  /api/app/account/delete    what will happen, to read before the press
 *   POST /api/app/account/delete    { understood: true, password, code? }
 *
 * Both are for someone who is signed in with a confirmed email address, and for nobody else:
 * also a person who has not accepted the newest terms (they may have come back only to delete),
 * one who never finished "18 and terms", and a paused account. Both stores ask that every account
 * can be deleted.
 *
 * Whose account it is, is decided by the sign-in alone: nothing in the address or in what was
 * sent can name another account. Both are refused while the founder's switch is off.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "confirmed");
  if (asked instanceof Response) return asked;
  if (!asked.switches.accountDeletion) return refuse("switched_off", DELETE_WORDS.off);
  return answer((await deleteAccountFor(asked.person!)) satisfies AppDeleteAccount);
}

export async function POST(request: Request) {
  const asked = await appRequest(request, "confirmed");
  if (asked instanceof Response) return asked;
  // Switched off while the screen was open: said with the sentence that nothing was deleted.
  if (!asked.switches.accountDeletion) return refuse("switched_off", DELETE_WORDS.off);
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    // (The gate has just read this very sign-in, so it is there.)
    const outcome = await deleteAccountPress(asked.person!, signInFrom(request.headers) ?? "", typeof sent === "object" ? sent : {});
    if ("refused" in outcome) return refuse("not_valid", outcome.refused);
    return answer(outcome satisfies AppDeleteDone);
  } catch (error) {
    console.error("[app account] deleting an account failed", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "error");
    return refuse("not_valid", DELETE_WORDS.failed);
  }
}
