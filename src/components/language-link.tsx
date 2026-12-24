"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * The small link "Language" at the foot of a page (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1b). It carries the page it stands on, with everything after the "?", so that someone on the way to a
 * booking comes back to the same sign-up page.
 */
export function LanguageLink({ label }: { label: string }) {
  const path = usePathname();
  const here = useSyncExternalStore(
    never,
    () => `${window.location.pathname}${window.location.search}`,
    () => path,
  );
  // (Nobody is sent back to this page from itself.)
  if (path === "/language") return null;
  return (
    <Link href={`/language?next=${encodeURIComponent(here)}`} className="underline-offset-2 hover:underline" data-language-link>
      {label}
    </Link>
  );
}
