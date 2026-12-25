"use client";

import { useEffect, useRef, useState } from "react";
import { clockOf, NOW_WORDS } from "@/lib/booking/now-words";
import { answerWithinSaid, asCustomerParts, namesRowSaid, requestsHeadingSaid, type AvailableNowSaid } from "@/lib/home/available-now-words";
import { say } from "@/lib/home/say";
import { AboutCustomer } from "./about-customer";
import { CustomerAccounts } from "./customer-accounts";
import { HostPhoto } from "./host-photo";
import type { NowRequest } from "./now-keeper";
import { POP_LOOK_TOP } from "./pop-at";

function secondsLeft(iso: string, now: number): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
}

/**
 * The box that pops out when someone asks a host for a call right now (plans/89-available-now-everywhere.md,
 * decisions 9 and 10): at the top of the screen, over whatever page is in front, with nothing greyed out (plans/172).
 * Each person asking is shown as her "Available now" page showed them: photo, name, rating as a customer, "ID
 * confirmed", her own note about them, the countdown, and Accept and Decline (no "Decline and block": the founder, 20 December 2026; a person is blocked after a call, or on their page). No sentences to read
 * and no price (it is her own): she has two minutes (the founder, 19 December 2026).
 *
 * It is the browser's own dialog. When it opens, the heading has the keyboard, not a button: a key she was about
 * to press on the page behind cannot answer a call. The box has no button to put it aside (the founder, 20 December
 * 2026: "no need to even have the 'Later' button"): it goes by itself when the time to answer is over. The Escape
 * key and a press on the page beside it still put it aside, so that nobody is ever held by it: nothing is
 * answered, the time to answer goes on, and a button in the top bar brings the box back. What she had typed on the
 * page behind is still there.
 *
 * `said`: its sentences in the host's language (plans/171, part 3, piece 3q; the area "available-now"), as the top
 * bar handed them to the keeper; null while nobody a box could open for is looking.
 */
/** Whether a point is on the page beside the box, not in it. */
function beside(box: HTMLElement, x: number, y: number): boolean {
  const at = box.getBoundingClientRect();
  return x < at.left || x > at.right || y < at.top || y > at.bottom;
}

export function NowRequestsBox(props: { said: AvailableNowSaid | null; open: boolean; requests: NowRequest[]; busy: string | null; problem: string | null; retryBlock: string | null; onAnswer: (id: string, what: "accept" | "decline" | "block") => void; onAside: () => void }) {
  const { said, requests, busy } = props;
  // (Never open without its words: there is nobody to open it for then.)
  const open = props.open && said !== null;
  const box = useRef<HTMLDialogElement>(null);
  /** The press now under way began on the page beside the box. */
  const downBeside = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // The clock for the countdowns: only while the box is open.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      heading.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      // The browser gives the keyboard back to where it was before the box. If that was the button "Call request
      // (1)", which had gone while the box was open and is back now, it goes to that button.
      if (document.activeElement === document.body) document.querySelector<HTMLElement>("[data-now-reopen]")?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={box}
      aria-labelledby="now-requests-heading"
      data-now-requests={open ? requests.length : 0}
      // The Escape key puts the box aside; it never answers.
      onCancel={(event) => {
        event.preventDefault();
        props.onAside();
      }}
      // A press on the page beside the box, begun and ended there, not one inside it: the same. (A press that
      // begins in the box and is let go beside it, as when text is marked, does nothing.)
      onPointerDown={(event) => {
        downBeside.current = event.target === event.currentTarget && beside(event.currentTarget, event.clientX, event.clientY);
      }}
      onClick={(event) => {
        const began = downBeside.current;
        downBeside.current = false;
        if (began && event.target === event.currentTarget && beside(event.currentTarget, event.clientX, event.clientY)) props.onAside();
      }}
      className={`${POP_LOOK_TOP} max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-stone-300 bg-white p-5 text-stone-900 shadow-2xl`}
    >
      {open && said && (
        <>
          <h2 id="now-requests-heading" ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
            {requestsHeadingSaid(said.now, requests.length, said.language)}
          </h2>
          {/* Said once to a screen reader when someone asks, with the names; the countdown below is not read out every second. */}
          <p role="status" className="sr-only">
            {say(said.now.askingNames, { count: requests.length, names: namesRowSaid(said.comma, requests.map((request) => request.customerName), said.language) }, said.language)}
          </p>
          {props.problem && (
            <p role="alert" className="mt-3 rounded border border-red-600 p-3 text-sm">
              {props.problem}
              {props.retryBlock && (
                <button type="button" onClick={() => props.onAnswer(props.retryBlock!, "block")} disabled={busy !== null} className="ml-3 min-h-11 rounded border border-red-600 px-3 py-1">
                  {/* plans/171, part 4. */}
                  {NOW_WORDS.blockAgain}
                </button>
              )}
            </p>
          )}
          {/* Nothing to read here: she has two minutes, so the callers come first (the founder, 19 December 2026). What
              she is told about a call that is paid for afterwards (plans/85, decisions 11 and 18) stands where she
              slides "Available now" on (now-slide.tsx), before anyone can ask. */}
          <ul className="mt-3 space-y-3">
            {requests.map((request) => {
              const seconds = now === null ? null : secondsLeft(request.respondBy, now);
              return (
                <li key={request.id} className="rounded-2xl border-2 border-green-700 p-4">
                  <div className="flex items-center gap-3">
                    <HostPhoto photoId={request.photoId} name={request.customerName} small />
                    <p className="text-lg font-semibold">
                      {/* A call that is paid for afterwards is every call now of a host who charges, at her own price: only the name. */}
                      {request.payAfter ? request.customerName : say(said.now.nameAndLength, { name: request.customerName, minutes: request.lengthMinutes }, said.language)}
                    </p>
                  </div>
                  <CustomerAccounts accounts={request.accounts} plain className="mt-1" />
                  <p className="mt-1 text-sm">
                    {/* One sentence. A star stands before an average and not before the word for too few ratings; that the ID is confirmed is drawn in green. */}
                    {asCustomerParts(said.now, request.rating ? `★ ${request.customerRating}` : request.customerRating, request.idConfirmed, said.language).map((part, index) =>
                      typeof part === "string" ? (
                        part
                      ) : (
                        <span key={index} className="text-green-700">
                          {part.good}
                        </span>
                      ),
                    )}
                  </p>
                  {/* Folded until she opens it: she may be sharing her screen. */}
                  {request.about && <AboutCustomer key={request.id} name={request.customerName} text={request.about} folded />}
                  <p className="mt-2 text-sm opacity-80">
                    {seconds === null ? "" : answerWithinSaid(said.now, seconds > 0 ? clockOf(seconds) : null, said.language)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    <button type="button" onClick={() => props.onAnswer(request.id, "accept")} disabled={busy !== null} className="min-h-11 rounded-full bg-green-700 px-5 py-2 font-semibold text-white disabled:opacity-60">
                      {said.now.accept}
                    </button>
                    <button type="button" onClick={() => props.onAnswer(request.id, "decline")} disabled={busy !== null} className="min-h-11 rounded-full border border-neutral-500 px-5 py-2 disabled:opacity-60">
                      {said.decline}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </dialog>
  );
}
