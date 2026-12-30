"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * "Cancel" inside a part that opens in place (a `<details>`): it shuts the part and empties its form.
 *
 * The part is shut right here, whoever opened it. It is also a link to the page without anything in its address, so
 * it works without a script too, and so what a refused step left in the address (the part held open, its sentence
 * on the page) goes with it. Where the address is already plain there is nowhere to go, and the press stays here
 * (Astra and CodeRabbit, 29 December 2026: a press that only went to the page left a part open that she had opened
 * by hand).
 */
export function ClosePart({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={className}
      data-close-part
      onClick={(event) => {
        const part = event.currentTarget.closest("details");
        if (!part) return;
        // Shut here in every case: going to the plain page shuts nothing that the address did not open (CodeRabbit).
        part.querySelector("form")?.reset();
        part.open = false;
        // The address is already plain: there is nowhere to go.
        if (window.location.search === "") event.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
