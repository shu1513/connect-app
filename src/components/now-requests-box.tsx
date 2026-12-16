"use client";

import { useEffect, useRef, useState } from "react";
import { clockOf, NOW_WORDS } from "@/lib/booking/now-words";
import { moneyText } from "@/lib/format";
import { AboutCustomer } from "./about-customer";
import { CustomerAccounts } from "./customer-accounts";
import { HostPhoto } from "./host-photo";
import type { NowRequest } from "./now-keeper";

function secondsLeft(iso: string, now: number): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
}

/**
 * The box that pops out when someone asks a host for a call right now (plans/89-available-now-everywhere.md,
 * decisions 9 and 10): in the middle of the screen, over whatever page is in front, with the page behind dimmed.
 * Each person asking is shown as her "Available now" page showed them: photo, name, rating as a customer, "ID
 * confirmed", her own note about them, the length and price, the countdown, and Accept, Decline, Decline and block.
 *
 * It is the browser's own dialog. When it opens, the heading has the keyboard, not a button: a key she was about
 * to press on the page behind cannot answer a call. "Not now" and the Escape key put the box aside: nothing is
 * answered, the time to answer goes on, and a button in the top bar brings the box back. What she had typed on the
 * page behind is still there.
 */
export function NowRequestsBox(props: { open: boolean; requests: NowRequest[]; busy: string | null; problem: string | null; retryBlock: string | null; onAnswer: (id: string, what: "accept" | "decline" | "block") => void; onAside: () => void }) {
  const { open, requests, busy } = props;
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // A request the host has pressed "Decline and block" on, waiting for her yes. It is asked about that request
  // only: when the request is gone, so is the question.
  const [confirmBlock, setConfirmBlock] = useState<string | null>(null);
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
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-stone-300 bg-white p-5 text-stone-900 shadow-2xl backdrop:bg-black/50"
    >
      {open && (
        <>
          <h2 id="now-requests-heading" ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
            {NOW_WORDS.requestsHeading(requests.length)}
          </h2>
          {/* Said once to a screen reader when someone asks, with the names; the countdown below is not read out every second. */}
          <p role="status" className="sr-only">
            {`${NOW_WORDS.requestsHeading(requests.length)}: ${requests.map((request) => request.customerName).join(", ")}`}
          </p>
          {props.problem && (
            <p role="alert" className="mt-3 rounded border border-red-600 p-3 text-sm">
              {props.problem}
              {props.retryBlock && (
                <button type="button" onClick={() => props.onAnswer(props.retryBlock!, "block")} disabled={busy !== null} className="ml-3 min-h-11 rounded border border-red-600 px-3 py-1">
                  {NOW_WORDS.blockAgain}
                </button>
              )}
            </p>
          )}
          {/* What she is told before she takes a call that is paid for afterwards (plans/85, decisions 11 and 18): above "Accept and start". */}
          {requests.some((request) => request.payAfter) && (
            <div className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-pay-after-host>
              <p>{NOW_WORDS.payAfterHost}</p>
              <p className="mt-2 opacity-80">{NOW_WORDS.payAfterHostFee}</p>
            </div>
          )}
          <ul className="mt-3 space-y-3">
            {requests.map((request) => {
              const seconds = now === null ? null : secondsLeft(request.respondBy, now);
              return (
                <li key={request.id} className="rounded-2xl border-2 border-green-700 p-4">
                  <div className="flex items-center gap-3">
                    <HostPhoto photoId={request.photoId} name={request.customerName} small />
                    <p className="text-lg font-semibold">
                      {request.customerName} — {request.payAfter ? NOW_WORDS.payAfterRequest(moneyText(request.pricePer15Cents)) : `${request.lengthMinutes} minutes, free`}
                    </p>
                  </div>
                  <CustomerAccounts accounts={request.accounts} plain className="mt-1" />
                  <p className="mt-1 text-sm">
                    As a customer: {request.customerRating === "New" ? "New" : `★ ${request.customerRating}`}
                    {request.idConfirmed && <span className="text-green-700"> · ID confirmed</span>}
                  </p>
                  {/* Folded until she opens it: she may be sharing her screen. */}
                  {request.about && <AboutCustomer key={request.id} name={request.customerName} text={request.about} folded />}
                  <p className="mt-2 text-sm opacity-80">
                    {seconds === null ? "" : seconds > 0 ? `${NOW_WORDS.answerWithinBefore}${clockOf(seconds)}${NOW_WORDS.answerWithinAfter}` : NOW_WORDS.timeUp}
                    {NOW_WORDS.acceptHint}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    <button type="button" onClick={() => props.onAnswer(request.id, "accept")} disabled={busy !== null} className="min-h-11 rounded-full bg-green-700 px-5 py-2 font-semibold text-white disabled:opacity-60">
                      {NOW_WORDS.accept}
                    </button>
                    <button type="button" onClick={() => props.onAnswer(request.id, "decline")} disabled={busy !== null} className="min-h-11 rounded-full border border-neutral-500 px-5 py-2 disabled:opacity-60">
                      {NOW_WORDS.decline}
                    </button>
                    <button type="button" onClick={() => setConfirmBlock(request.id)} disabled={busy !== null} className="min-h-11 rounded-full border border-red-600 px-5 py-2 text-red-700 disabled:opacity-60">
                      {NOW_WORDS.declineAndBlock}
                    </button>
                  </div>
                  {/* Asked in the box itself: a browser's own "are you sure" box would freeze this page, signs of life included. */}
                  {confirmBlock === request.id && (
                    <p className="mt-3 text-sm">
                      {NOW_WORDS.blockSure(request.customerName, "website")}{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmBlock(null);
                          props.onAnswer(request.id, "block");
                        }}
                        disabled={busy !== null}
                        className="ml-2 min-h-11 rounded bg-red-600 px-3 py-1 font-medium text-white"
                      >
                        {NOW_WORDS.blockYes}
                      </button>
                      <button type="button" onClick={() => setConfirmBlock(null)} className="ml-3 min-h-11 underline underline-offset-2">
                        {NOW_WORDS.blockNo}
                      </button>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="opacity-70">{NOW_WORDS.asideHint}</span>
            <button type="button" onClick={props.onAside} className="min-h-11 rounded-full border border-neutral-400 px-5 py-2">
              {NOW_WORDS.aside}
            </button>
          </p>
        </>
      )}
    </dialog>
  );
}
