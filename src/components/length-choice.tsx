"use client";

/**
 * The drop-down of call lengths on a host's page, for a host who offers more lengths than fit as buttons
 * (plans/75-easier-to-use.md, choice C). It sends its form as soon as a length is picked, so that length's times
 * are shown with no second press. (The calendar of open times needs scripts in the browser anyway, to know the
 * visitor's time zone.)
 */
export function LengthChoice({ name, chosen, choices, className }: { name: string; chosen: number; choices: { minutes: number; words: string }[]; className?: string }) {
  return (
    // autoComplete off: a browser that puts back what was picked last (on "back", or a reload) would show one length over another length's times.
    <select name={name} defaultValue={chosen} autoComplete="off" className={className} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
      {choices.map((one) => (
        <option key={one.minutes} value={one.minutes}>
          {one.words}
        </option>
      ))}
    </select>
  );
}
