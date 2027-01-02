"use client";

import { useTransition } from "react";
import { SlideSwitch } from "./slide-switch";

/**
 * The slide "Show my YouTube videos" beside a linked account (plans/205-one-videos-slide.md): a host's new videos as
 * posts on her page (plans/103-new-videos-as-posts.md) and a person's newest videos for the hosts they book
 * (plans/166-a-customers-videos-for-his-host.md), moved by one press. The press sends the new position to the server
 * with the channel this page showed; the page then comes back with what became of it.
 */
export function VideosSlide(props: { id: string; channel: string; on: boolean; label: string; change: (formData: FormData) => Promise<void> }) {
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
          form.set("on", on ? "1" : "0");
          await props.change(form);
        })
      }
    />
  );
}
