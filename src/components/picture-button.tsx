"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore } from "react";

const KINDS = ["image/jpeg", "image/png", "image/webp"];
const nothing = () => () => {};

/**
 * The button that opens the phone's or computer's picture chooser (plans/203-after-a-bad-call.md, part C): a real
 * button, "Add a picture (optional)", and once a picture is chosen its name beside it and "Change the picture".
 * No sentence about pictures stands beside it. A file that is no JPEG, PNG or WebP picture, or is too large, is
 * refused the moment it is chosen, in red under the button, and is not kept.
 *
 * `name`: the field the picture is sent in by the form around it. Without a name the form never sends it: then
 * whoever draws the button sends the picture (`onChosen`), and the button is drawn only once the page's script
 * runs, because without the script nobody would send it. With a name and without the script, it is the browser's
 * own field.
 */
export function PictureButton({ name, required, maxBytes, said, onChosen }: { name?: string; required?: boolean; maxBytes: number; said: { add: string; change: string; wrongKind: string; tooLarge: string }; onChosen?: (file: File | null) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const scriptRuns = useSyncExternalStore(nothing, () => true, () => false);

  const choose = (file: File | null) => {
    const why = !file ? null : !KINDS.includes(file.type) ? said.wrongKind : file.size > maxBytes ? said.tooLarge : null;
    if (why && input.current) input.current.value = "";
    const kept = why ? null : file;
    setRefused(why);
    setChosen(kept?.name ?? null);
    onChosen?.(kept);
  };
  // A picture chosen in the browser's own field before the page's script ran is kept: the field stays the same
  // one, and the picture is looked at now (CodeRabbit on #817).
  const early = useEffectEvent(() => {
    const file = input.current?.files?.[0];
    if (file) choose(file);
  });
  useEffect(() => early(), []);
  if (!name && !scriptRuns) return null;

  // One label and one field in both states. Without the page's script it is the browser's own field, which shows
  // the chosen file's name by itself; with it, the field is out of sight and the label is the button.
  return (
    <div data-picture-button>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={id} className={scriptRuns ? "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-neutral-500 px-5 py-2 font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2" : "block"}>
          {chosen ? said.change : said.add}
          <input ref={input} id={id} name={name} type="file" accept={KINDS.join(",")} required={required} className={scriptRuns ? "sr-only" : "mt-1 block w-full"} onChange={(event) => choose(event.target.files?.[0] ?? null)} />
        </label>
        {chosen && (
          <span dir="auto" className="min-w-0 break-all opacity-70" data-picture-name>
            {chosen}
          </span>
        )}
      </div>
      {refused && (
        <p role="alert" className="mt-2 text-red-700" data-picture-refused>
          {refused}
        </p>
      )}
    </div>
  );
}
