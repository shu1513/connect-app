import { LocalTime } from "@/components/local-time";
import type { Part } from "@/lib/booking/book-words";
import { callsPauseOf } from "@/lib/missed-calls/missed-calls";
import { pauseBox } from "@/lib/missed-calls/pause-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { takeCallsAgainAction } from "@/app/host/actions";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * The box of a host who is paused for missed calls (plans/99-host-misses-calls.md): why, what
 * follows a next miss, and the button to start again (none when only Connect can lift it). A host
 * who was away (plans/155) reads one sentence and always has the button. The
 * founder wanted it where she lands when she next opens Connect, so it is on the home page and on
 * the Hosting page. Nothing for a host who is taking calls.
 *
 * In her language (plans/171, part 3, piece 3r): the areas "calls-pause" and "calls-pause-refusals".
 */
export async function CallsPauseBox({ hostId, from }: { hostId: string; /** The page the box is on: where she is back after the press. */ from: "home" | "hosting" }) {
  const pause = await callsPauseOf(hostId);
  if (!pause) return null;
  const language = await viewerLanguage();
  const box = pauseBox({ lift: pause.lift, missed: pause.missed, supportEmail: SUPPORT_EMAIL, away: pause.away }, { words: words(language, "calls-pause"), refusals: words(language, "calls-pause-refusals"), language });
  return (
    <section role="alert" className="mt-6 rounded border border-red-600 p-3 text-sm" data-calls-paused={pause.away ? "away" : pause.lift}>
      <p className="font-semibold">{box.title}</p>
      {box.paragraphs.map((parts, at) => (
        <p key={at} className="mt-2">
          <Parts parts={parts} />
        </p>
      ))}
      {box.button && (
        <form action={takeCallsAgainAction} className="mt-3">
          <input type="hidden" name="from" value={from} />
          <button type="submit" className="min-h-11 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {box.button}
          </button>
        </form>
      )}
    </section>
  );
}
