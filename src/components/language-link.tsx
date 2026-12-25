"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * The small link "Language" at the foot of a page (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1b). It carries the page it stands on, with everything after the "?", so that someone on the way to a
 * booking comes back to the same sign-up page.
 *
 * Not on a page that was opened with a one-time key in its address (the new-password page, "unsubscribe"): the
 * key would be copied into another address. Such a page is one step, and keeps the language it has.
 */
export function LanguageLink({ label, className = "underline-offset-2 hover:underline" }: { label: string; /** The look of the link, where a foot draws its links its own way (the visitor's front page). */ className?: string }) {
  const path = usePathname();
  const asked = useSearchParams();
  // (And nobody is sent back to the page "Language" from itself.)
  if (path === "/language" || asked.has("token")) return null;
  // (Read as text, not counted: an iPhone from before 2023 cannot count what follows the "?".)
  const after = asked.toString();
  const here = after ? `${path}?${after}` : path;
  return (
    <Link href={`/language?next=${encodeURIComponent(here)}`} className={className} data-language-link>
      {label}
    </Link>
  );
}
