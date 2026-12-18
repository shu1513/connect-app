import { calendarAppStep } from "@/lib/app-door/calendar-steps";
import { serviceOf } from "@/lib/calendar/services";

/** "Your calendar" on the phone app's Account screen, for Outlook: src/lib/app-door/calendar-steps.ts. */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  return calendarAppStep(request, (await context.params).step, serviceOf("microsoft")!);
}
