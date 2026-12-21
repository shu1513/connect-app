import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { AppAnswer, AppNoteField, AppProposeWeek } from "../../../src/lib/app-door/types";
import { KeepWeek } from "@/hosting/keep-week";
import { MarkTimes, type MarkedSent } from "@/hosting/mark-times";
import { ask } from "@/lib/api";
import { proposeWeekOf } from "@/lib/calendar-rules";
import { timesOf } from "@/lib/proposal-rules";
import { Button, Notice, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";

/**
 * "Propose another time" under Accept and Decline (plans/69-home-page-in-order.md, decision 4):
 * a third button, drawn like Decline (the founder, 7 December 2026: a link before; plans/92-shorter-home-boxes.md),
 * that unfolds a day and time and the button to send it. The day and time are hers as she
 * sets them, in her calendar's time zone, which the field's label names: nothing is converted on
 * the phone, and the time zone the label named goes back with the press.
 *
 * She chooses the time on a calendar (plans/102-propose-on-a-calendar.md, part 2; the founder, 8 December 2026: "a
 * mini calendar where I can just click on that calendar and then confirm to propose the new time. the calendar would
 * include all my existing books and such"): three days of her calendar with what she is taken for, on which a tap
 * puts the block of the call, as long as the person asked for (`KeepWeek`, the calendar of "A time for one person").
 * Its numbers are asked for when the form is opened, each time, so they are fresh. The block and the day-and-time
 * field hold the same time, and nothing is sent before she presses the button. Without those numbers (no connection,
 * a server from before them, numbers for another time zone than the form names) the field stands alone, as before.
 *
 * Each screen draws this with her calendar's time zone as its `key`: if that time zone changes
 * while the form is open (the screens read the server again by themselves), the form starts
 * again, empty and folded. A time she chose under the old zone's name is never sent under the new
 * one: a proposal ends the person's request, and that cannot be undone.
 *
 * The app decides nothing: a time that touches a call of hers, one that is too soon, the very
 * time that was asked for, are all refused by the server, in its own sentence.
 *
 * Since plans/131-propose-all-free-times.md (part 3) the form offers every time that works, as the website's does:
 * her open hours are in it already (green), and a tap adds an hour for this person only (`MarkTimes`). The server
 * sends that calendar with the same answer (`times`), and what she marks goes back as `{ zone, stretches }`. Where
 * it is missing (a server from before it, a calendar for another time zone), the one-time form above stands, as before.
 */
export function Propose({
  bookingId,
  propose,
  busy,
  disabled,
  timesOnly = false,
  refused = null,
  note,
  onSend,
}: {
  /** The request the time is proposed for: its calendar is asked for by this. */
  bookingId: string;
  propose: NonNullable<AppAnswer["propose"]>;
  busy: boolean;
  disabled: boolean;
  /** For an invitation (plans/155, part 3), which is only ever sent as every time that works: without that calendar there is no form, and one sentence says so. */
  timesOnly?: boolean;
  /** The server's sentence when it refused what this form sent: drawn right above the send button she pressed, so it is in sight (below the button it could lie under the screen's edge). */
  refused?: string | null;
  /** The field for her own words with the times (plans/155, part 4); only the form with every time that works has it. */
  note?: AppNoteField | null;
  /** The day and time she chose ("2026-12-05T17:00"; empty when none was chosen), and the time zone the form named. Or, from the form with every time that works: the times she marked. */
  onSend: (sent: { start: string; zone: string } | MarkedSent) => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [picker, setPicker] = useState<AppProposeWeek | null>(null);
  /** The calendar was asked for and has not come yet: neither form is drawn, so one never turns into the other under her finger. */
  const [asking, setAsking] = useState(false);
  /** Which asking is the newest: an answer to an older one, or one that arrives after the form has gone, is dropped. */
  const newest = useRef(0);
  useEffect(() => () => void newest.current++, []);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    // Closed: an answer still on its way is dropped, and the calendar is forgotten, so that a form opened again never
    // shows what she was taken for a while ago. Until the fresh numbers arrive nothing of the form is drawn.
    const mine = ++newest.current;
    setPicker(null);
    setAsking(next);
    if (!next) return;
    void ask<AppProposeWeek>(`/api/app/bookings/${bookingId}/propose-week`, { body: {} }).then((got) => {
      if (mine !== newest.current) return;
      setAsking(false);
      // Anything but a whole answer for the form's own time zone: the field alone.
      setPicker(got.ok ? proposeWeekOf(got.data, propose.zone) : null);
    });
  };

  // The form with every time that works, when the server sent its calendar for this form's own time zone.
  const times = picker ? timesOf(picker.times, propose.zone) : null;
  /** A form with a send button is drawn: the refusal stands in it, above that button. Otherwise under the button that opens the form. */
  const inForm = open && !asking && (times !== null || !timesOnly);
  return (
    <View style={{ gap: 8 }}>
      <Button label={open ? `Close (${propose.label.toLowerCase()})` : propose.label} kind="plain" disabled={disabled} onPress={toggle} />
      {open && asking ? (
        <Words soft>One moment…</Words>
      ) : open && times ? (
        <MarkTimes times={times} busy={busy} disabled={disabled} refused={refused} note={note} onSend={onSend} />
      ) : open && timesOnly ? (
        <Words soft>Your calendar could not be loaded. Please try again.</Words>
      ) : open ? (
        <>
          {picker ? <KeepWeek week={picker.week} start={start} minutes={picker.minutes} lengthWords={picker.lengthWords} disabled={disabled} onStart={setStart} asked={picker.asked} askedKey={picker.askedKey} opensOn={picker.askedFor} /> : null}
          <WhenField label={propose.start} kind="moment" value={start} onChange={setStart} disabled={disabled} />
          <Words soft>{propose.hint}</Words>
          {refused ? <Notice>{refused}</Notice> : null}
          <Button label={propose.send} kind="plain" busy={busy} disabled={disabled} onPress={() => onSend({ start, zone: propose.zone })} />
        </>
      ) : null}
      {refused && !inForm ? <Notice>{refused}</Notice> : null}
    </View>
  );
}
