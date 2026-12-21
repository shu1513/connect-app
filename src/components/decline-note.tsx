"use client";

import { useEffect, useState } from "react";

/**
 * The field for a host's own words with a "no" (plans/155-away-pause-invitation-and-note.md, rule 30). It stands
 * under the row and belongs to the row's "Decline" form (`formId`); "Add a note" (`foldId`, a `<details>` beside
 * the button) shows it. While that is folded shut the field is switched off, so words she typed and then folded
 * away are not sent with her "no": the same as in the phone apps.
 */
export function DeclineNote({ formId, foldId, label, max }: { formId: string; foldId: string; label: string; max: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const fold = document.getElementById(foldId);
    if (!(fold instanceof HTMLDetailsElement)) return;
    const sync = () => setOpen(fold.open);
    fold.addEventListener("toggle", sync);
    // She may have opened it before this page came alive: that press was not heard.
    sync();
    return () => fold.removeEventListener("toggle", sync);
  }, [foldId]);
  return <textarea form={formId} name="note" rows={2} maxLength={max} disabled={!open} aria-label={label} className="block w-full max-w-xl rounded border border-neutral-400 p-2" />;
}
