/**
 * Where Microsoft sends a person back after "Connect Outlook" (plans/145-calls-in-your-own-calendar/04-connect-outlook.md).
 * This one address is registered with Microsoft. What it does is in src/lib/calendar/web-steps.ts.
 */
import type { NextRequest } from "next/server";
import { serviceOf } from "@/lib/calendar/services";
import { returnToWebsite } from "@/lib/calendar/web-steps";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return returnToWebsite(request, serviceOf("microsoft")!);
}
