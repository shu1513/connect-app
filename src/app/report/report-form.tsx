"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { PictureButton } from "@/components/picture-button";
import { sendReport, sendReportKeep } from "./actions";

/**
 * The report's form (plans/203-after-a-bad-call.md, part C): the reason, the words, and one picture, on one page.
 *
 * Without a picture the form is sent as it always was (`sendReport`), also where the page's script does not run.
 * With a picture, the report goes first and the picture after it, to its own address: a picture that is not taken
 * never loses the report. Whatever happens to the picture, the person lands on the report's own page, which says
 * it and lets them try again.
 *
 * `picture`: null where a report takes no picture at all (a report about a post). `noReasons`: the reasons that
 * take none; the button is not there while one of them is chosen.
 */
export function ReportForm({
  context,
  contextId,
  reasons,
  textMax,
  picture,
  said,
}: {
  context: string;
  contextId: string;
  reasons: { key: string; label: string }[];
  textMax: number;
  picture: { noReasons: readonly string[]; maxBytes: number; said: { add: string; change: string; wrongKind: string; tooLarge: string } } | null;
  said: { what: string; choose: string; more: string; send: string };
}) {
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, startSending] = useTransition();
  const takes = picture !== null && !picture.noReasons.includes(reason);
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";

  const send = (event: FormEvent<HTMLFormElement>) => {
    if (!takes || !file) return;
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startSending(async () => {
      // 1. The report. (A refusal sends the person back to the form by itself.)
      const saved = await sendReportKeep(form);
      // 2. The picture, to its own address. Its answer is where to go; without one, the report's own page.
      let to = saved.to;
      if (saved.picture) {
        // (No answer at all: the page says that the picture was not added.)
        to = saved.lost;
        try {
          const body = new FormData();
          body.set("picture", file);
          const answer = await fetch(saved.picture, { method: "POST", body, headers: { accept: "application/json" } });
          // (An answer that is no address: a report that takes no picture after all, say. Then only the thank-you.)
          if (!answer.ok && answer.status < 500) to = saved.to;
          const told: unknown = answer.ok ? await answer.json() : null;
          const address = told !== null && typeof told === "object" && "to" in told ? told.to : null;
          if (typeof address === "string" && address.startsWith("/report/saved/")) to = address;
        } catch {
          // The report is saved: its page says so, and that the picture was not added. It can be added there.
        }
      }
      window.location.assign(to);
      // (Until the next page is there, the button stays as it is: a second press would be a second report.)
      await new Promise(() => {});
    });
  };

  return (
    <form action={sendReport} onSubmit={send} className="mt-6 space-y-4 text-sm" data-report-form>
      <input type="hidden" name="context" value={context} />
      <input type="hidden" name="contextId" value={contextId} />
      <label className="block">
        {said.what}
        <select
          name="reason"
          required
          className={field}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            // A reason that takes no picture: one that was chosen before is let go, and is not sent later either.
            if (picture?.noReasons.includes(event.target.value)) setFile(null);
          }}
        >
          <option value="" disabled>
            {said.choose}
          </option>
          {reasons.map((one) => (
            <option key={one.key} value={one.key}>
              {one.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        {said.more}
        <textarea dir="auto" name="text" rows={5} maxLength={textMax} className={field} />
      </label>
      {takes && <PictureButton maxBytes={picture.maxBytes} said={picture.said} onChosen={setFile} />}
      <Send label={said.send} sending={sending} />
    </form>
  );
}

/** "Send report". One press is one report: it waits while the report is on its way, with or without a picture. */
function Send({ label, sending }: { label: string; sending: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={sending || pending} className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60">
      {label}
    </button>
  );
}
