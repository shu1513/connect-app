"use client";

import { useTransition } from "react";
import { SlideSwitch } from "./slide-switch";

/**
 * A person's slide "Show my newest videos to hosts I book" beside a linked account
 * (plans/166-a-customers-videos-for-his-host.md, rules 1 to 4). A press sends the new position to the server with the
 * channel this page showed; the page then comes back with what became of it.
 */
export function CustomerVideosSlide(props: { id: string; channel: string; on: boolean; label: string; back: "host" | "account"; change: (formData: FormData) => Promise<void> }) {
  const [busy, start] = useTransition();
  return (
    <SlideSwitch
      on={props.on}
      label={props.label}
      busy={busy}
      onChange={(on) =>
        start(async () => {
          const form = new FormData();
          form.set("id", props.id);
          form.set("channel", props.channel);
          form.set("back", props.back);
          form.set("on", on ? "1" : "0");
          await props.change(form);
        })
      }
    />
  );
}
