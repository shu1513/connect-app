import Link from "next/link";

/**
 * A host's own words under a message from Creator Blvd (plans/155-away-pause-invitation-and-note.md, rules 26 and
 * 28): shown as hers, as plain text (a web address in it is not a link), with a small "Report" that opens the
 * report form of the request it belongs to.
 *
 * `report`: "Report" in the reader's language, which the page hands in (the area "videos", where the word stands once).
 */
export function HostNote({ note, report }: { note: { words: string; bookingId: string }; report: string }) {
  return (
    <p className="mt-3 break-words whitespace-pre-line" dir="auto" data-host-note={note.bookingId}>
      {note.words}{" "}
      <Link href={`/report?booking=${note.bookingId}`} className="underline underline-offset-2 opacity-70" data-host-note-report>
        {report}
      </Link>
    </p>
  );
}
