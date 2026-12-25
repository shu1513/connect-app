import { useState } from "react";
import type { AppZoneChoice } from "../../../src/lib/app-door/types";
import { useWords } from "@/lib/language";
import { zoneShown, zonesMatching } from "@/lib/where-rules";
import { Button, Field, TextLink, Tick, Words } from "@/ui/pieces";

/**
 * The list a time zone is chosen from (plans/96-short-time-zone-list.md): the server's short list
 * as rows, the current zone ticked, and "More time zones" last, which opens a search through every
 * zone the server accepts. Shown while a screen's "Change" is open; closing it forgets what was typed.
 * A current zone that has no row (picked from the search and not saved yet, or a server from before the
 * short list) gets a ticked row of its own, first.
 *
 * `onTouch` is told of every press and every letter, for a screen that counts them. Without `zones` there is no
 * "More time zones": only the short list (a visitor on a host's page, plans/148-time-zone-on-a-host-page.md).
 */
export function ZoneList({ common = [], zones, value, onPick, onTouch }: { common?: readonly AppZoneChoice[]; zones?: readonly string[]; value: string; onPick: (zone: string) => void; onTouch?: () => void }) {
  // The list's own words in the language in effect (plans/171, piece 2a). The names of its rows come with `common`.
  const words = useWords("zones");
  const [more, setMore] = useState(false);
  const [typed, setTyped] = useState("");
  const found = zones ? zonesMatching(typed, zones) : [];
  return (
    <>
      {common.some((one) => one.zone === value) ? null : <Tick label={zoneShown(value)} checked onChange={() => onPick(value)} />}
      {common.map((one) => (
        <Tick key={one.zone} label={one.name} checked={one.zone === value} onChange={() => onPick(one.zone)} />
      ))}
      {zones ? (
        <TextLink
          label={more ? words.closeSearch : words.moreInApp}
          onPress={() => {
            onTouch?.();
            setMore(!more);
            setTyped("");
          }}
        />
      ) : null}
      {zones && more ? (
        <>
          <Field
            label={words.find}
            value={typed}
            onChangeText={(next) => {
              onTouch?.();
              setTyped(next);
            }}
            autoCapitalize="none" autoCorrect={false}
            placeholder={words.findExample}
          />
          {found.map((one) => (
            <Button key={one} label={one.replace(/_/g, " ")} kind="plain" onPress={() => onPick(one)} />
          ))}
          {typed.trim() && found.length === 0 ? <Words soft>{words.noneFound}</Words> : null}
        </>
      ) : null}
    </>
  );
}
