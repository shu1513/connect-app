import { useContext } from "react";
import { Text } from "react-native";
import type { AppPart } from "../../../src/lib/app-door/types";
import { dateOnly, localTime } from "@/lib/home-rules";
import { ShownZone } from "@/lib/shown-zone";
import { Words } from "./pieces";

/**
 * A sentence the server sends in parts (plans/45-phone-apps/06-asking-for-a-call.md): plain words,
 * words to stress, and exact moments, which the phone writes in its own time zone (to the second
 * where the sentence is about a call's record: `seconds`; as its day alone where the hour would only
 * be in the way, such as the day an offer would start: `day`). Under a host's calendar whose visitor picked
 * another zone, in that zone (`ShownZone`).
 */
export function Sentence({ parts, soft = false, lead = "", seconds = false, day = false }: { parts: AppPart[]; soft?: boolean; lead?: string; seconds?: boolean; day?: boolean }) {
  const zone = useContext(ShownZone) ?? undefined;
  return (
    <Words soft={soft}>
      {lead}
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <Text key={index} style={{ fontWeight: "700" }}>
            {part.bold}
          </Text>
        ) : (
          day ? dateOnly(part.time, zone) : localTime(part.time, { seconds, zone })
        ),
      )}
    </Words>
  );
}
