import type { ReactNode } from "react";
import { warm } from "./warm-ui";

/**
 * One part of the Hosting page (plans/183-hosting-rows-open-in-place.md): a row with the part's name that opens
 * in place when it is pressed, and closes again. Closed, the whole page is a short list.
 *
 * `id`: the part's name in the page's address ("/host#paid"), which links on other pages and in emails lead to;
 * `OpenPart` opens the part such a link names. `value`: a few grey words on the row that say what is set now.
 * `open`: drawn open, which the page does for the part a step was just done in (`?at=`, src/lib/profiles/host-part.ts).
 * `said`: what that step has to say, at the top of the open part, where she is looking.
 */
export function FoldPart({ id, title, value, open = false, said, children }: { id: string; title: string; value?: ReactNode; open?: boolean; said?: string | null; children: ReactNode }) {
  return (
    <section id={id} className={warm.part} data-part>
      <details open={open}>
        <summary className={warm.partHead}>
          <h2 className={warm.partName}>{title}</h2>
          {value ? (
            <span className={warm.partValue} data-part-value>
              {value}
            </span>
          ) : null}
        </summary>
        <div className={warm.partBody}>
          {said ? (
            <p role="status" className="mb-3 rounded border border-neutral-400 p-3 text-sm" data-part-said>
              {said}
            </p>
          ) : null}
          {children}
        </div>
      </details>
    </section>
  );
}
