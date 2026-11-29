import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppPhoneRegistered } from "@/lib/app-door/types";
import { isPhoneAddress, registerPhone } from "@/lib/notifications/phone-notices";

/**
 * The phone app registers this installation for notifications
 * (plans/45-phone-apps/12-notifications.md):
 *
 *   POST /api/app/phones   { address, platform: "ios" | "android" }
 *
 * For the signed-in person, in the very sign-in the request came with: the registration ends with
 * that sign-in, whichever way it ends. A paused person is registered too (a refund's answer still
 * reaches them). Answers with the registration's own id, which the phone keeps to end it later.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (!isPhoneAddress(sent.address) || (sent.platform !== "ios" && sent.platform !== "android")) return refuse("not_valid");
  const body: AppPhoneRegistered = { phone: await registerPhone({ userId: me.id, sessionId: me.sessionId, address: sent.address, platform: sent.platform, now: new Date() }) };
  return answer(body);
}
