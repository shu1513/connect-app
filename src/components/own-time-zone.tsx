"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
/** The browser's own time zone; empty if the browser will not say. It must never stop the form from working. */
function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/**
 * Sends the browser's own time zone along with a form, without showing anything. Empty until the
 * browser has said it, and when the browser will not say: the server then saves no zone.
 */
export function OwnTimeZone() {
  const zone = useSyncExternalStore(never, browserZone, () => "");
  return <input type="hidden" name="timeZone" value={zone} />;
}
