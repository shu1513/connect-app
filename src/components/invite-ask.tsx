"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** The words of the button and of the question it opens (`hostSaid`, src/lib/membership/host-words.ts). */
export type InviteAskSaid = { button: string; title: string; what: string; hint: string; yes: string; notNow: string };

function Send({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60" data-invite-yes>
      {label}
    </button>
  );
}

/**
 * "Invite Sam to my membership", and what it asks before anything is sent (plans/195-invite-with-a-message.md; the
 * founder, 30 December 2026: "there should be a confirmation screen where the host can see how much this membership
 * is and how much time Sam Lee gets ..., and optionally send Sam Lee a message").
 *
 * The question opens in place, where the button stood: no box over the page (plans/172-no-centre-pop-ups.md).
 * "Invite" sends the form to `action`, with `fields` and what she wrote as "message"; "Not now" puts the button
 * back, and nothing was sent. `max`: the longest message, in characters (the server counts again).
 */
export function InviteAsk({ action, fields, said, max, buttonClass, startOpen = false }: { action: (formData: FormData) => void | Promise<void>; fields: Record<string, string>; said: InviteAskSaid; max: number; buttonClass: string; /** The question stands open when the page comes: she has just made her first membership for this very person (plans/199). */ startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const title = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Someone who uses the keyboard or a screen reader is taken to the question when it opens, and back to the button when it closes.
  useEffect(() => {
    if (open) title.current?.focus();
    else if (wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // One form, whichever is shown: before the page's script runs (and in a browser without it) the button is an
  // ordinary one that invites at once, with no message, as it always did.
  return (
    <form action={action} data-invite-confirm={open ? "open" : "closed"}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {open ? (
        <>
          <h2 ref={title} tabIndex={-1} className="text-base font-semibold outline-none">
            {said.title}
          </h2>
          <p className="mt-1">{said.what}</p>
          <textarea name="message" rows={2} maxLength={max} dir="auto" placeholder={said.hint} aria-label={said.hint} className="mt-3 block w-full rounded-2xl border border-neutral-400 bg-white p-3" />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Send label={said.yes} />
            <button type="button" className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 py-2 font-medium" onClick={() => setOpen(false)} data-invite-not-now>
              {said.notNow}
            </button>
          </div>
        </>
      ) : (
        <button
          ref={button}
          type="submit"
          className={buttonClass}
          onClick={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
          data-invite-ask
        >
          {said.button}
        </button>
      )}
    </form>
  );
}
