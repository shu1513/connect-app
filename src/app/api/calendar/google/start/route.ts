/**
 * "Connect Google Calendar" on the Account page (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): sends the person to
 * Google's own screen. What it does is in src/lib/calendar/web-steps.ts.
 */
import { serviceOf } from "@/lib/calendar/services";
import { startOnWebsite } from "@/lib/calendar/web-steps";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return startOnWebsite(request, serviceOf("google")!);
}
