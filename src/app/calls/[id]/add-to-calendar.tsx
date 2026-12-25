import { CALENDAR_ENTRY_FILE_NAME } from "@/lib/calendar/ics";
import type { CallWords } from "@/lib/home/call-words";

/**
 * "Add to calendar" on a booked call's page (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part
 * 2a): one button that opens three choices. It is the fallback for a person whose mail service did not put the
 * call into their calendar by itself, so it is small, and no sentence stands beside it.
 *
 * "Google Calendar" and "Outlook" open that calendar's own "new event" page in a new tab, with the call filled
 * in: the title, the time and the call's address go there through the person's own browser, and nothing is sent
 * by our server. The third choice downloads the person's own entry as a file. It is a plain link, not the site's
 * own kind: the answer is a file, not a page.
 *
 * `said`: the page's words (the area "call") in the reader's language.
 */
export function AddToCalendar({ google, outlook, file, said }: { google: string; outlook: string; file: string; said: Pick<CallWords, "addToCalendar" | "calendarGoogle" | "calendarOutlook" | "calendarFile"> }) {
  const choice = "inline-flex min-h-11 items-center underline underline-offset-2";
  return (
    <details className="mt-2 text-sm" data-add-to-calendar>
      <summary className="inline-flex min-h-11 cursor-pointer items-center rounded border border-neutral-500 px-3 py-1.5">{said.addToCalendar}</summary>
      <ul className="mt-1">
        <li>
          <a href={google} target="_blank" rel="noopener noreferrer" className={choice} data-calendar-choice="google">
            {said.calendarGoogle}
          </a>
        </li>
        <li>
          <a href={outlook} target="_blank" rel="noopener noreferrer" className={choice} data-calendar-choice="outlook">
            {said.calendarOutlook}
          </a>
        </li>
        <li>
          <a href={file} download={CALENDAR_ENTRY_FILE_NAME} className={choice} data-calendar-choice="file">
            {said.calendarFile}
          </a>
        </li>
      </ul>
    </details>
  );
}
