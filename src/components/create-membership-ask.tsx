"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** The words of the button, and of the form it opens: its heading and its two buttons (`hostSaid`, src/lib/membership/host-words.ts). */
export type CreateMembershipSaid = { button: string; title: string; create: string; notNow: string };

/** The button the Enter key presses (see below). Not while the form is on its way: the same membership is not sent twice. */
function EnterKey() {
  const { pending } = useFormStatus();
  return <button type="submit" tabIndex={-1} aria-hidden disabled={pending} className="sr-only" />;
}

/**
 * The form's two buttons. While it is on its way neither answers: "Create membership" is not sent twice, and "Not
 * now" does not close a form that is being saved. "Not now" is a link to the page without the form, so it also
 * works before the page's script runs.
 */
function Buttons({ said, closeHref, onClose }: { said: CreateMembershipSaid; closeHref: string; onClose: () => void }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex basis-full flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60" data-create-yes>
        {said.create}
      </button>
      <a
        href={closeHref}
        aria-disabled={pending || undefined}
        className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 py-2 font-medium aria-disabled:opacity-60"
        onClick={(event) => {
          event.preventDefault();
          if (pending) return;
          onClose();
          // The address no longer names the form: loading the page again does not open it by itself.
          window.history.replaceState(null, "", closeHref);
        }}
        data-create-not-now
      >
        {said.notNow}
      </a>
    </div>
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
      <EnterKey />
      <h2 ref={title} tabIndex={-1} className="basis-full text-base font-semibold outline-none">
        {said.title}
      </h2>
      {problem && (
        <p role="alert" className="basis-full rounded border border-red-600 p-3" data-create-problem>
          {problem}
        </p>
      )}
      {children}
      <Buttons said={said} closeHref={closeHref} onClose={() => setOpen(false)} />
    </form>
  );
}
