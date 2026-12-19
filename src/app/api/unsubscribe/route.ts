import { stopFollowEmailsWithToken } from "@/lib/follows/emails";
import { readStops, unsubscribeWithToken } from "@/lib/notifications/unsubscribe";
import { stopWaitWithToken } from "@/lib/waits/waits";

/**
 * One-click unsubscribe, as mail programs send it (a POST with the token in the address). The
 * address also says which emails it stops: reminders, or with `what=follows` the emails about
 * hosts the person follows, or with `what=wait` and a host being told when that host has a time
 * open (plans/149). Each stops only its own kind.
 */
export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  const token = params.get("token") ?? "";
  if (readStops(params.get("what")) === "wait") {
    const stopped = await stopWaitWithToken(token, params.get("host") ?? "");
    return new Response(stopped ? "Stopped." : "Unknown link.", { status: stopped ? 200 : 404 });
  }
  const follows = readStops(params.get("what")) === "follows";
  const ok = follows ? await stopFollowEmailsWithToken(token) : await unsubscribeWithToken(token);
  return new Response(ok ? (follows ? "Emails about hosts you follow are switched off." : "Reminder emails are switched off.") : "Unknown link.", { status: ok ? 200 : 404 });
}
