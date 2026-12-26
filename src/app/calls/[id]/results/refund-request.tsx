import { AutoRefundSeen } from "@/components/auto-refund-watch";
import { autoNoticeOut } from "@/lib/refunds/auto-notice";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { AboutPop } from "@/components/about-pop";
import { LocalTime } from "@/components/local-time";
import type { Call } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import type { RefundReading } from "@/lib/call-page/refund";
import type { RecordWords } from "@/lib/call-page/refund-words";
import { KeptForCase } from "@/components/kept-for-case";
import type { Kept } from "@/lib/kept-for-case";
import { MESSAGE_MAX, NOTE_MAX, type RequestView } from "@/lib/refunds/requests";
import { answerAfterAction, answerRequestAction, askRefundAction, closeRequestAction, declineRequestAction } from "../actions";
import { APP_NAME } from "@/lib/home/app-name";
import { PartialRefund } from "./partial-refund";

const field = "mt-1 block w-full rounded border border-neutral-400 bg-transparent px-3 py-1.5";
const button = "rounded bg-blue-600 px-4 py-2 font-medium text-white";

/** What a screen reader hears for the two "✕" of the connection record, in the reader's language: "Back" (the area "app") and "Close" (the area "home-calendar"). */
type Said = { back: string; close: string };

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. */
function Parts({ parts, seconds = false }: { parts: Part[]; seconds?: boolean }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} seconds={seconds} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/** A call's connection record: one table with a row for each person (the trusted record, plans/173), and under it when each was connected. What it is and is not is behind the small "i" beside its title. Its words are the ones the phone app is sent (src/lib/call-page/refund-words.ts). */
function QualityRecord({ record, back, said }: { record: RecordWords; /** While the customer is still asking: where the box's "×" leads, back to the two reasons (the founder, 24 December 2026: after "Connection issue" "you can't go back"). */ back?: string; said: Said }) {
  return (
    <div className="mt-3 rounded border border-neutral-400/60 p-3" data-quality-record>
      {/* (Positioned: the little box of the "i" hangs under this row and greys out nothing.) */}
      <div className="relative flex items-center gap-1">
        <p className="font-medium">{record.title}</p>
        <AboutPop label={record.about.label} lines={record.about.lines} close={said.close} />
        {back && (
          <Link href={back} aria-label={said.back} className="-my-3 -me-2 ms-auto inline-flex size-11 shrink-0 items-center justify-center text-base text-[#57534e]" data-refund-back>
            ✕
          </Link>
        )}
      </div>
      {record.unknown && <p className="mt-2 font-medium">{record.unknown}</p>}
      {record.source && (
        <p className="mt-1 opacity-80" data-record-source>
          {record.source}
        </p>
      )}
      {record.rows.length > 0 && (
        <div className="mt-2 overflow-x-auto">
          {/* A heading cell stands in the middle by itself unless it is told its side: "left" on the table told it, "start" does not. */}
          <table className="text-start [&_th]:text-start" data-record-table>
            <thead>
              <tr className="border-b border-neutral-400">
                <th className="py-1 pe-3 font-medium">{record.gradesTitle}</th>
                {record.columns.map((column, at) => (
                  <th key={column} className={`py-1 font-medium${at < record.columns.length - 1 ? " pe-3" : ""}`}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {record.rows.map((row) => (
                <tr key={row.label} className="border-b border-neutral-300/30">
                  <th scope="row" className="py-1 pe-3 text-start font-normal">
                    {row.label}
                  </th>
                  {row.cells.map((cell, at) => (
                    <td key={at} className={`py-1 tabular-nums${at < row.cells.length - 1 ? " pe-3" : ""}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="mt-3 space-y-1">
        {record.connections.map((connection, at) => (
          <li key={at}>
            <Parts parts={connection} seconds />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The three choices for each charge, the same before and after the money is taken: "Full refund", "Partial refund", "No refund", in that order (the founder, 24 December 2026). */
function Choices({ charges, chosen }: { charges: Array<{ paymentId: string; legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; lessMostCents: number; lessOver: string }>; /** The choice already saved for a charge, if any. */ chosen?: (paymentId: string) => string | undefined }) {
  return (
    <>
      {charges.map((charge) => (
        <fieldset key={charge.paymentId} className="mt-3">
          <legend className="font-medium">{charge.legend}</legend>
          <label className="mt-1 flex items-center gap-2">
            <input type="radio" name={`choice:${charge.paymentId}`} value="nothing" required /> {charge.nothing}
          </label>
          <PartialRefund paymentId={charge.paymentId} label={charge.less} fieldLabel={charge.lessField} unit={charge.lessHint} mostCents={charge.lessMostCents} over={charge.lessOver} />
          <label className="mt-1 flex items-center gap-2">
            <input type="radio" name={`choice:${charge.paymentId}`} value="full" defaultChecked={chosen?.(charge.paymentId) === "full"} /> {charge.full}
          </label>
        </fieldset>
      ))}
    </>
  );
}

/**
 * Everything about a refund request on the call's results page: the customer's
 * way to ask, where a request stands, and the host's (or the founder's) answer.
 *
 * What is shown to whom, and every sentence of it, is read in one place
 * (src/lib/call-page/refund.ts), from which the phone app is answered too. Only
 * the founder's own lines are written here: the app has none of them. They stay English: only she reads them.
 */
export function RefundRequest(props: {
  call: Call;
  role: "host" | "customer" | "admin";
  /** A full admin login, whatever the person's role on the call. */
  founder: boolean;
  refund: RefundReading;
  /** The request as it was read, for what only a form in a browser needs. */
  view: RequestView | null;
  /** "connection" or "other" while the customer is filling in the form. */
  asking: string | null;
  /** The way to ask is behind the page's three dots: nothing is drawn here until it was pressed there (`opened`). */
  tucked?: boolean;
  opened?: boolean;
  /** For staff only: the mark "kept for a case" on this request, if it is on (plans/81, rule 2). */
  kept?: Kept | null;
  said: Said;
}) {
  const { call, role, refund, view } = props;
  const page = `/calls/${call.id}/results`;

  // ---- No request yet: only the customer sees anything, and only while they can ask.
  if (refund.ask) {
    const { words, record } = refund.ask;
    const chosen = words.reasons.find((one) => one.reason === props.asking);
    // Until a reason is chosen: one line, "Ask for a refund", and under it, closed until it is pressed, who decides,
    // until when, and the two reasons (plans/153-after-a-call-less-to-read.md: nothing to read that was not asked for).
    if (!chosen) {
      if (props.tucked && !props.opened) return null;
      return (
        <details id="refund" className="mt-2 scroll-mt-4 text-sm" open={props.tucked || props.opened} data-refund-ask>
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">{words.title}</summary>
          <div className="mt-1 rounded border border-neutral-400 p-4">
            <p className="opacity-80">
              <Parts parts={words.intro} />
            </p>
            <p className="mt-3 flex flex-wrap gap-4">
              {words.reasons.map((one) => (
                <Link key={one.reason} href={`${page}?ask=${one.reason}#refund`} className="underline underline-offset-2">
                  {one.label}
                </Link>
              ))}
            </p>
          </div>
        </details>
      );
    }
    return (
      <section id="refund" className="mt-6 scroll-mt-4 rounded border border-neutral-400 p-4 text-sm">
        <h2 className="text-lg font-semibold">{words.title}</h2>
        <p className="mt-1 opacity-80">
          <Parts parts={words.intro} />
        </p>
        {record && <QualityRecord record={record.words} back={`${page}?refund=1#refund`} said={props.said} />}
        <form action={askRefundAction} className="mt-3 max-w-xl">
            <input type="hidden" name="callId" value={call.id} />
            <input type="hidden" name="reason" value={chosen.reason} />
            {record && <input type="hidden" name="seen" value={record.seen} />}
            <label className="block">
              {chosen.noteLabel}
              <textarea dir="auto" name="note" rows={2} maxLength={NOTE_MAX} required={chosen.reason === "other"} className={field} />
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button type="submit" className={button}>
                {words.send}
              </button>
              <Link href={page} className="underline underline-offset-2">
                {words.no}
              </Link>
            </div>
        </form>
      </section>
    );
  }
  if (!refund.request || !view) return null;

  // ---- A request exists.
  const { status, words, record, recordGone } = refund.request;
  const { answer, after, decline } = words;

  return (
    <section id="refund" className="mt-6 scroll-mt-4 rounded border border-neutral-400 p-4 text-sm" data-refund-request={status}>
      <h2 className="text-lg font-semibold">{words.title}</h2>
      <p className="mt-1">
        <Parts parts={words.asked} />
      </p>
      {words.note && (
        <p className="mt-1">
          <bdi>{words.note}</bdi>
        </p>
      )}

      {/* The notice of an automatic answer has been on the host's own screen (the mark stands at its beginning): her home row for it has done its work
          (plans/177-automatic-refund-row-and-my-calls.md, part 1). Only for her, never on the founder's look. */}
      {role === "host" && autoNoticeOut(view.request) && <AutoRefundSeen callId={call.id} />}
      {words.decided &&
        (words.decided.small ? (
          <div className="mt-3">
            <p className="font-medium">
              <Parts parts={words.decided.head} />
            </p>
            <ul className="mt-1 list-disc ps-5">
              {words.decided.lines.map((line, index) => (
                <li key={view.answers[index]?.paymentId ?? index}>{line}</li>
              ))}
            </ul>
            <p className="mt-1 opacity-80">{words.decided.small}</p>
          </div>
        ) : (
          <p className="mt-3 font-medium">
            <Parts parts={words.decided.head} />
          </p>
        ))}
      {words.message && <p className="mt-1">{words.message}</p>}
      {words.standing && (
        <p className={`mt-3 ${words.standing.strong ? "font-medium" : "opacity-80"}`}>
          <Parts parts={words.standing.words} />
        </p>
      )}

      {record && <QualityRecord record={record} said={props.said} />}
      {recordGone && <p className="mt-3 opacity-70">{recordGone}</p>}

      {(answer || after || decline) && (
        <div className="mt-4 border-t border-neutral-400/40 pt-4">
          {role !== "host" && <p className="mb-2 font-medium">{`You are answering as ${APP_NAME}, in the host's place.`}</p>}
          {answer ? (
            <form action={answerRequestAction} className="max-w-xl">
              <input type="hidden" name="callId" value={call.id} />
              <p>
                <Parts parts={answer.intro} />
              </p>
              <Choices charges={answer.charges} chosen={(paymentId) => view.answers.find((a) => a.paymentId === paymentId)?.choice} />
              <label className="mt-3 block">
                {answer.messageLabel}
                <textarea dir="auto" name="message" rows={2} maxLength={MESSAGE_MAX} className={field} />
              </label>
              <button type="submit" className={`mt-3 ${button}`}>
                {answer.send}
              </button>
              <p className="mt-2 opacity-70">{answer.small}</p>
            </form>
          ) : after ? (
            // After the money was taken: the same choices, in this one box. No payment below has a form of its own meanwhile.
            <form action={answerAfterAction} className="max-w-xl" data-refund-after>
              <input type="hidden" name="callId" value={call.id} />
              <p>{after.intro}</p>
              <Choices charges={after.charges} />
              {/* Each refund's own number, made when the form is shown: the same form sent twice gives back once. */}
              {after.charges.map((charge) => (
                <input key={charge.paymentId} type="hidden" name={`request:${charge.paymentId}`} value={randomUUID()} />
              ))}
              <label className="mt-3 block">
                {after.messageLabel}
                <textarea dir="auto" name="message" rows={2} maxLength={MESSAGE_MAX} className={field} />
              </label>
              <button type="submit" className={`mt-3 ${button}`}>
                {after.send}
              </button>
              <p className="mt-2 opacity-70">{after.small}</p>
            </form>
          ) : decline ? (
            <form action={declineRequestAction} className="max-w-xl">
              <input type="hidden" name="callId" value={call.id} />
              <p>{decline.intro}</p>
              <label className="mt-3 block">
                {decline.messageLabel}
                <textarea dir="auto" name="message" rows={2} maxLength={MESSAGE_MAX} className={field} />
              </label>
              <button type="submit" className="mt-3 rounded border border-neutral-500 px-3 py-1.5">
                {decline.button}
              </button>
            </form>
          ) : null}
          {props.founder && props.role !== "host" && (
            <form action={closeRequestAction} className="mt-4 flex flex-wrap items-center gap-3" data-close-request>
              <input type="hidden" name="callId" value={call.id} />
              <label className="inline-flex min-h-11 items-center gap-2">
                <input type="checkbox" name="sure" /> I am sure
              </label>
              <button type="submit" className="underline underline-offset-2">
                Close this request without an answer
              </button>
            </form>
          )}
        </div>
      )}
      {/* Staff's button "There is a case, keep this": also on a request that was answered long ago. */}
      {props.founder && <KeptForCase kind="request" id={view.request.id} kept={props.kept ?? null} />}
    </section>
  );
}
