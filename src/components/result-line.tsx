/**
 * How one of her posts did (plans/161-post-results.md): "320 views · 32 opened your page (10%) · 3 requests · 2 from
 * new people". In a narrow column the line breaks between its parts, never inside one, and no line starts or ends
 * with a dot: every part brings its dot in front of it, and the row is pulled toward its start by a dot's width, so the dot of
 * the first part on each line is cut off.
 */
export function ResultLine({ line }: { line: string }) {
  return (
    <span className="block overflow-hidden" aria-label={line}>
      <span className="-ms-[1em] flex flex-wrap" aria-hidden>
        {line.split(" · ").map((part, index) => (
          <span key={index} className="whitespace-nowrap before:inline-block before:w-[1em] before:text-center before:content-['·']">
            {part}
          </span>
        ))}
      </span>
    </span>
  );
}
