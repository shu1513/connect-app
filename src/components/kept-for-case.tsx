import { caseOverAction, keepForCaseAction } from "@/app/admin/kept-actions";
import { LocalTime } from "@/components/local-time";
import { KEEP_REASON_MAX, type Kept, type KeptKind } from "@/lib/kept-for-case";

/** What the mark keeps, in staff's words. */
const WHAT: Record<KeptKind, string> = {
  report: "the picture of this report and the emails about it",
  request: "the texts of this refund request and the emails about it",
};

/**
 * Staff's button "There is a case, keep this" on a report or a refund request, and its line while it is on
 * (plans/81-do-not-delete-yet.md, rule 2). Shown to staff only: the page that draws it has asked who is looking.
 */
export function KeptForCase({ kind, id, kept }: { kind: KeptKind; id: string; kept: Kept | null }) {
  if (kept) {
    return (
      <div className="mt-3 rounded border border-neutral-500 p-3 text-sm" dir="ltr" lang="en" data-kept-for-case="on">
        <p className="font-medium">
          Kept for a case since <LocalTime iso={kept.since.toISOString()} dateOnly /> by {kept.byName}.{kept.reason ? ` Reason: ${kept.reason}` : ""}
        </p>
        <p className="mt-1 opacity-70">The app does not delete {WHAT[kind]} while this is on. It never switches itself off.</p>
        <form action={caseOverAction} className="mt-2">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          {/* The mark as it is shown here: a newer one is not ended by this page. */}
          <input type="hidden" name="since" value={kept.since.toISOString()} />
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
            The case is over
          </button>
        </form>
      </div>
    );
  }
  return (
    <form action={keepForCaseAction} className="mt-3 rounded border border-neutral-400/60 p-3 text-sm" dir="ltr" lang="en" data-kept-for-case="off">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <label className="block">
        Is there a legal claim, a complaint, or a request from the police, a court or another authority that needs {WHAT[kind]}? Write in one sentence who asked and when.
        <input name="reason" required maxLength={KEEP_REASON_MAX} className="mt-1 block w-full rounded border border-neutral-400 bg-transparent px-3 py-1.5" />
      </label>
      <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
        There is a case, keep this
      </button>
    </form>
  );
}
