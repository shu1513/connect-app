"use client";

import { useTransition } from "react";
import { SlideSwitch } from "./slide-switch";

/**
 * The host's slide "Show my new videos on Connect" for one network (plans/103-new-videos-as-posts.md).
 * A press sends the new position to the server; the page then comes back with what became of it.
 */
export function VideosSlide(props: { network: string; on: boolean; label: string; change: (formData: FormData) => Promise<void> }) {
  const [busy, start] = useTransition();
  return (
    <SlideSwitch
      on={props.on}
      label={props.label}
      busy={busy}
      onChange={(on) =>
        start(async () => {
          const form = new FormData();
          form.set("network", props.network);
          form.set("on", on ? "1" : "0");
          await props.change(form);
        })
      }
    />
  );
}
