"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** The words of the button, and of the form it opens: its heading and its two buttons (`hostSaid`, src/lib/membership/host-words.ts). */
export type CreateMembershipSaid = { button: string; title: string; create: string; notNow: string };

function Send({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60" data-create-yes>
      {label}
    </button>
  );
}

/**
 * "Offer Sam a membership", for a host who has no membership yet, on the page after a good call
 * (plans/199-first-membership-after-a-call.md; the founder, 31 December 2026). The button opens, where it stood, the
 * form of her membership: `children` are its fields, drawn by the page as on her Hosting row. No box over the page
 * (plans/172-no-centre-pop-ups.md), and no sentence beside the button (his: "the button is enough").
 *
 * "Create membership" sends the form to `action`, with `fields`; "Not now" puts the button back, and nothing was
 * saved. `startOpen`: the page's address names the form (after a refusal, or with her calendar over it): it is open
 * when the page comes, with `problem` in it. The button is a link to that address, so it also works before the
 * page's script runs.
 */
export function CreateMembershipAsk({ action, fields, said, openHref, closeHref, startOpen, problem, buttonClass, children }: { action: (formData: FormData) => void | Promise<void>; fields: Record<string, string>; said: CreateMembershipSaid; openHref: string; closeHref: string; startOpen: boolean; problem: string | null; buttonClass: string; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const title = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const wasOpen = useRef(false);
  // Someone who uses the keyboard or a screen reader is taken to the form when it opens, and back to the button when it closes.
  useEffect(() => {
    if (open) title.current?.focus();
    else if (wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return (
      <a
        ref={button}
        href={openHref}
        className={buttonClass}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
        data-create-ask
      >
        {said.button}
      </a>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end gap-3" data-create-membership>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {/* The Enter key in the price field presses a form's first button. That is this one, which no eye and no screen reader meets: it sends the form as "Create membership" does, and not as "Add members-only hours", which stands before that button. */}
      <button type="submit" tabIndex={-1} aria-hidden className="sr-only" />
      <h2 ref={title} tabIndex={-1} className="basis-full text-base font-semibold outline-none">
        {said.title}
      </h2>
      {problem && (
        <p role="alert" className="basis-full rounded border border-red-600 p-3" data-create-problem>
          {problem}
        </p>
      )}
      {children}
      <div className="flex basis-full flex-wrap items-center gap-3">
        <Send label={said.create} />
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 py-2 font-medium"
          onClick={() => {
            setOpen(false);
            // The address no longer names the form: loading the page again does not open it by itself.
            window.history.replaceState(null, "", closeHref);
          }}
          data-create-not-now
        >
          {said.notNow}
        </button>
      </div>
    </form>
  );
}
