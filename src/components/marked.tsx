import { Fragment, type ReactNode } from "react";
import { partsOf } from "@/lib/home/say";

/**
 * A sentence with a link or strong words in it (plans/171-the-app-in-your-language.md): the
 * sentence carries marks, "Our <privacy>Privacy Policy</privacy> explains…", and each marked
 * stretch is drawn by the page. A mark the page does not know is shown as plain words.
 */
export function Marked({ sentence, marks }: { sentence: string; marks: Record<string, (words: string) => ReactNode> }) {
  return (
    <>
      {partsOf(sentence).map((part, place) => (
        <Fragment key={place}>{typeof part === "string" ? part : (marks[part.mark]?.(part.text) ?? part.text)}</Fragment>
      ))}
    </>
  );
}
