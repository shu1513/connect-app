import { useState } from "react";
import { View } from "react-native";
import type { AppAnswer } from "../../../src/lib/app-door/types";
import { Button, TextLink, Words } from "@/ui/pieces";
import { WhenField } from "@/ui/when";

/**
 * "Propose another time" under Accept and Decline (plans/69-home-page-in-order.md, decision 4):
 * folded until asked for, then a day and time and the button. The day and time are hers as she
 * sets them, in her calendar's time zone, which the field's label names: nothing is converted on
 * the phone, and the time zone the label named goes back with the press.
 *
 * Each screen draws this with her calendar's time zone as its `key`: if that time zone changes
 * while the form is open (the screens read the server again by themselves), the form starts
 * again, empty and folded. A time she chose under the old zone's name is never sent under the new
 * one: a proposal ends the person's request, and that cannot be undone.
 *
 * The app decides nothing: a time that touches a call of hers, one that is too soon, the very
 * time that was asked for, are all refused by the server, in its own sentence.
 */
export function Propose({ propose, busy, disabled, onSend }: { propose: NonNullable<AppAnswer["propose"]>; busy: boolean; disabled: boolean; /** The day and time she chose ("2026-12-05T17:00"; empty when none was chosen), and the time zone the form named. */ onSend: (sent: { start: string; zone: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  return (
    <View>
      <TextLink label={open ? `Close (${propose.label.toLowerCase()})` : propose.label} onPress={() => setOpen(!open)} />
      {open ? (
        <>
          <WhenField label={propose.start} kind="moment" value={start} onChange={setStart} disabled={disabled} />
          <Words soft>{propose.hint}</Words>
          <Button label={propose.send} kind="plain" busy={busy} disabled={disabled} onPress={() => onSend({ start, zone: propose.zone })} />
        </>
      ) : null}
    </View>
  );
}
