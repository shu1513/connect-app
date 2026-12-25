import { Fragment, type ReactNode } from "react";
import type { LinkedPart } from "@/lib/contributions/contribution-page";

/**
 * A sentence with words that lead somewhere, as src/lib/contributions/contribution-page.ts hands it over in
 * parts (plans/171, part 4, piece 4k): `links` says how the page draws each such stretch, by the name of its
 * mark. A stretch the page has no link for is shown as its plain words.
 */
export function Linked({ parts, links }: { parts: LinkedPart[]; links: Record<string, ((text: string) => ReactNode) | null | undefined> }) {
  return (
    <>
      {parts.map((part, place) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <strong key={place}>{part.bold}</strong>
        ) : (
          // Each such stretch keeps its own direction (<bdi>), as in `Marked`: a name in it is not swapped with its neighbours in a sentence written from the right.
          <Fragment key={place}>{links[part.to] ? <bdi>{links[part.to]!(part.text)}</bdi> : part.text}</Fragment>
        ),
      )}
    </>
  );
}
