import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppNoticeOpened } from "@/lib/app-door/types";
import { isNoticeId, noticeFor } from "@/lib/notifications/phone-notices";

/**
 * A notification was touched: where does it lead? (plans/45-phone-apps/12-notifications.md)
 *
 *   POST /api/app/phones/notice   { phone, notice }
 *
 * A notification carries only an id of its own; the phone adds the id of its own registration.
 * The server answers with a screen of the app, for the signed-in person, on the phone and in the
 * sign-in it was sent to, and only while what it was about is still so. Somebody else's, one from an earlier sign-in on this phone, one that is
 * over and one that never existed are all "not found": the app then opens its home and says
 * nothing of what the notification was.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  // (The one answer that carries a sentence, "… has written to you", is said in the asker's language.)
  const target = isNoticeId(sent.notice) && isNoticeId(sent.phone) ? await noticeFor({ id: me.id, sessionId: me.sessionId }, sent.phone, sent.notice, new Date(), asked.language) : null;
  if (!target) return refuse("not_found", undefined, undefined, asked.language);
  const body: AppNoticeOpened = target;
  return answer(body);
}
