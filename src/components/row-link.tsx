import Link from "next/link";
import { warm } from "@/components/warm-ui";

/**
 * The one link of a row that is pressed as a whole (the founder, 23 December 2026: "Open" on every row "repeats
 * itself"; "just make those clickable"): a small grey "›" at the row's end, reaching over the whole row. The row
 * itself carries `warm.row`. `label`: what the link is called for someone who does not see the row ("Open: Emma").
 * A row with a step of its own ("Cancel request", "Finish") keeps that step and gets no such link.
 */
export function RowLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className={warm.rowLink} data-row-link>
      {/* "On to this row's page": the sign points the way the page reads. On a page written from the right the browser itself draws "›" as "‹", like a bracket, so nothing is turned by hand (plans/171, part 6, rule 3). */}
      <span aria-hidden>›</span>
    </Link>
  );
}
