import type { IdBoxStand } from "@/lib/safety/identity-rules";
import { ConfirmIdBox } from "./confirm-id-box";
import { SitePage } from "./site-page";

/**
 * Shown in place of a booking form that has a page of its own (a time a host keeps for someone, a member's
 * booking) when the customer must pass the identity check first: the same box as under a chosen time on her page
 * (confirm-id-box.tsx; plans/200-confirm-id-where-you-book.md, choice J). `next`: this page, to come back to.
 */
export function ConfirmIdFirst({ userId, reason, hostName, next, stand }: { userId: string; reason: "free" | "host"; hostName: string; next: string; stand: IdBoxStand }) {
  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <div className="rounded-xl border border-neutral-400 p-4" data-request-box="confirm_id" role="status">
        <ConfirmIdBox userId={userId} reason={reason} hostName={hostName} next={next} stand={stand} />
      </div>
    </SitePage>
  );
}
