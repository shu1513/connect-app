import { Text } from "react-native";
import type { AppPart } from "../../../src/lib/app-door/types";
import { dateOnly, localTime } from "@/lib/home-rules";
import { Words } from "./pieces";

/**
 * A sentence the server sends in parts (plans/45-phone-apps/06-asking-for-a-call.md): plain words,
 * words to stress, and exact moments, which the phone writes in its own time zone (to the second
 * where the sentence is about a call's record: `seconds`; as its day alone where the hour would only
 * be in the way, such as the day an offer would start: `day`).
 */
export function Sentence({ parts, soft = false, lead = "", seconds = false, day = false }: { parts: AppPart[]; soft?: boolean; lead?: string; seconds?: boolean; day?: boolean }) {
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
          day ? dateOnly(part.time) : localTime(part.time, { seconds })
        ),
      )}
    </Words>
  );
}
