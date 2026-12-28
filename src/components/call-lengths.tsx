import { warm } from "@/components/warm-ui";
import type { Language } from "@/lib/home/languages";
import { lengthSaid } from "@/lib/home/length-words";
import { words } from "@/words/areas";

/**
 * The lengths a call can have, to choose one from: a host offers one to three (plans/146-three-typed-call-lengths.md),
 * so each is a row, the length on the left and its price on the right, and there is no drop-down any more. A single
 * length is plain words: there is nothing to choose. Each row is a plain link that shows that length's times at once,
 * and the page is loaded again, as plan 70 (choice I) decided: the calendar opens on the first open day again. So the
 * rows are plain <a> links on purpose, not <Link>, which would keep the calendar's chosen day.
 *
 * It stands on her page (the ordinary way and, for a member, the membership's) and on "Next call with …" after a
 * call (plans/157-next-call-first.md). `href` is the page with a length chosen, `section` the part of the page the
 * list belongs to; `price` is null where no price is said (a member books with membership time).
 *
 * `language`: the reader's, for "Call length" and the lengths themselves (plans/171, piece 2e). A page whose own
 * sentences have not been moved yet hands English. Drawn on the server only: it reads the words itself.
 */
export function CallLengths({ href, section, lengths, chosen, price, language }: { /** The page with this length chosen. */ href: (minutes: number) => string; section: "ask" | "member"; lengths: number[]; chosen: number; price: ((minutes: number) => string) | null; language: Language }) {
  const said = words(language, "host-page");
  const lengthWords = words(language, "lengths");
  const row = (minutes: number) => (
    <>
      <span>{lengthSaid(lengthWords, minutes, language)}</span>
      {/* (With a rough figure behind it, plans/182, part 13, the price may take a second line on a narrow phone; a bare amount has no space to break at.) */}
      {price ? <span className="text-right">{price(minutes)}</span> : null}
    </>
  );
  return (
    <div className="mt-5 text-sm" data-lengths={section}>
      <p id={`${section}-length`}>{said.callLength}</p>
      {lengths.length === 1 ? (
        <p className={`${warm.lengthOnly} mt-1`} data-length-only>
          {row(lengths[0])}
        </p>
      ) : (
        <div className="mt-1 flex flex-col gap-2" role="group" aria-labelledby={`${section}-length`}>
          {lengths.map((minutes) => (
            <a key={minutes} href={href(minutes)} aria-current={minutes === chosen ? "true" : undefined} className={warm.length}>
              {row(minutes)}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
