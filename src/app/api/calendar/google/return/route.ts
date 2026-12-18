/**
 * Where Google sends a person back after "Connect Google Calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md).
 * This one address is registered with Google. What it does is in src/lib/calendar/web-steps.ts.
 */
import type { NextRequest } from "next/server";
import { serviceOf } from "@/lib/calendar/services";
import { returnToWebsite } from "@/lib/calendar/web-steps";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return returnToWebsite(request, serviceOf("google")!);
}
