"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * "Cancel" inside a part that opens in place (a `<details>`): it shuts the part and empties its form.
 *
 * It is a link to the page without anything in its address, so it works without a script too, and so a part that
 * the address opened (after a refused step, which also left its sentence on the page) is left by going to the plain
 * page. Where the address is already plain, going there would change nothing and the part would stay open (Astra,
 * 29 December 2026): there the part is shut right here.
 */
export function ClosePart({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={className}
      data-close-part
      onClick={(event) => {
        const part = event.currentTarget.closest("details");
        if (!part || window.location.search !== "") return;
        event.preventDefault();
        part.querySelector("form")?.reset();
        part.open = false;
      }}
    >
      {children}
    </Link>
  );
}
