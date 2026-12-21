import Link from "next/link";
import { HOST_NOTE_WORDS } from "@/lib/booking/host-note";

/**
 * A host's own words under a message from Creator Blvd (plans/155-away-pause-invitation-and-note.md, rules 26 and
 * 28): shown as hers, as plain text (a web address in it is not a link), with a small "Report" that opens the
 * report form of the request it belongs to.
 */
export function HostNote({ note }: { note: { words: string; bookingId: string } }) {
  return (
    <p className="mt-3 break-words whitespace-pre-line" data-host-note={note.bookingId}>
      {note.words}{" "}
      <Link href={`/report?booking=${note.bookingId}`} className="underline underline-offset-2 opacity-70" data-host-note-report>
        {HOST_NOTE_WORDS.report}
      </Link>
    </p>
  );
}
