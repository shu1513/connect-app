"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { InvitationPop as Invitation } from "@/app/api/membership/invitation/route";
import { LocalTime } from "./local-time";
import { closeBeside, POP_LOOK_TOP, pressBegan } from "./pop-at";
import { warm } from "./warm-ui";

/** How often a page in view asks whether its person has been invited. */
const ASK_MS = 15_000;
/** The invitations this browser has shown already: each is shown once. */
const SEEN_KEY = "connect.invitations-shown";

function wasShown(inviteId: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as unknown[]).includes(inviteId);
  } catch {
    return false;
  }
}

function markShown(inviteId: string) {
  try {
    const before = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as unknown[];
    // The last few are enough: an invitation is open for 24 hours.
    localStorage.setItem(SEEN_KEY, JSON.stringify([...before.filter((one) => typeof one === "string" && one !== inviteId), inviteId].slice(-20)));
  } catch {
    // A browser that keeps nothing shows it again on the next page: better twice than never.
  }
}

/**
 * An invitation to a host's membership, shown once at the top of the screen (not in the middle, and with nothing
 * greyed out: plans/172-no-centre-pop-ups.md), over whatever page
 * is in front (plans/124-invite-after-a-call.md; the founder, 14 December 2026: "The goal is for
 * the customer to see right away the invite while it is still fresh just from the call.").
 *
 * It is drawn with the top bar of every page of someone who is signed in, so it is never on the
 * page of a live call, which has no bar. It asks when the page is drawn and every few seconds while
 * the page is in view. "See the invitation" leads to the invitation's own page; "Not now", the
 * Escape key and a press beside the box close it. Either way it does not come back in this browser: the
 * invitation stays on the host's page and in the email, as before.
 *
 * It has no sentence of its own: every word is sent by its address, in the reader's language (plans/171,
 * part 4, piece 4b2; src/app/api/membership/invitation/route.ts).
 */
export function InvitationPop({ userId }: { userId: string }) {
  const [shown, setShown] = useState<Invitation | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const answer = await fetch("/api/membership/invitation", { headers: { "x-connect-for": userId }, cache: "no-store" })
        .then((reply) => (reply.ok ? (reply.json() as Promise<{ invitation: Invitation | null }>) : null))
        .catch(() => null);
      const invitation = answer?.invitation ?? null;
      // (Looked at again: the tab may have gone out of view while the question was on its way, and a box nobody
      // saw must not count as shown.)
      if (over || !invitation || document.visibilityState !== "visible" || wasShown(invitation.inviteId)) return;
      markShown(invitation.inviteId);
      setShown(invitation);
    };
    void ask();
    const timer = setInterval(() => void ask(), ASK_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [userId]);

  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (shown && !dialog.open) {
      // Another box of the browser's may be open (a call request): this one then waits its turn on top of it.
      dialog.showModal();
      heading.current?.focus();
    } else if (!shown && dialog.open) dialog.close();
  }, [shown]);

  return (
    <dialog
      ref={box}
      aria-labelledby="invitation-pop-heading"
      data-invitation-pop={shown?.inviteId ?? ""}
      onClose={() => setShown(null)}
      // Nothing behind it is greyed out, so the page looks as it is; a press on the page beside the box closes it, as "Not now" does.
      onPointerDown={pressBegan}
      onClick={closeBeside}
      className={`${POP_LOOK_TOP} max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-stone-300 bg-white p-5 text-stone-900 shadow-2xl`}
    >
      {shown && (
        <>
          <h2 id="invitation-pop-heading" ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
            {shown.title}
          </h2>
          <p className="mt-2 text-sm">{shown.words.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href={shown.see.href} className={warm.button} onClick={() => setShown(null)} data-invitation-see>
              {shown.see.label}
            </Link>
            <button type="button" className="inline-flex min-h-11 items-center rounded-full border border-stone-300 px-4 text-sm font-semibold" onClick={() => setShown(null)} data-invitation-not-now>
              {shown.notNow}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
