import { answer, appRequest } from "@/lib/app-door/gate";
import type { AppPhoneEnded } from "@/lib/app-door/types";
import { endPhone, isPhoneAddress } from "@/lib/notifications/phone-notices";

/**
 * The phone app ends its registration for notifications: "stop sending here"
 * (plans/45-phone-apps/12-notifications.md, decision 8):
 *
 *   POST /api/app/phones/end   { phone, address }
 *
 * Asked while signing out, and also afterwards: a sign-out made offline is told to the server
 * when it can be reached again, and by then the app is signed out. So this is for anyone who
 * comes the app's way and names both the registration's id and its address, as only that phone
 * can. Ending can only ever stop notifications. The answer is the same whether or not there was
 * such a registration.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "anyone");
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof sent.phone === "string" && /^[0-9a-f-]{36}$/i.test(sent.phone) && isPhoneAddress(sent.address)) {
    await endPhone({ phoneId: sent.phone.toLowerCase(), address: sent.address, now: new Date() });
  }
  const body: AppPhoneEnded = { ended: true };
  return answer(body);
}
