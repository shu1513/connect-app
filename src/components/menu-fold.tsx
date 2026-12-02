"use client";

import { useEffect, useRef } from "react";

/**
 * "Menu" in the top bar on a phone (plans/75-easier-to-use.md, choice J). It is the browser's own fold with
 * nothing inside it: the links stand after it in the bar, and the styles show them while it is open
 * (warm-ui.css). So it opens with scripts switched off, and each link is on the page once.
 *
 * The one thing done here: a press on a link of the bar closes the menu. Moving to another page does not always
 * draw the bar anew ("Home" pressed on the home page), and the menu would stay open over the page.
 */
export function MenuFold({ label, className }: { label: string; className: string }) {
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const menu = fold.current;
    const bar = menu?.parentElement;
    if (!menu || !bar) return;
    const close = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a")) menu.open = false;
    };
    bar.addEventListener("click", close);
    return () => bar.removeEventListener("click", close);
  }, []);
  return (
    <details ref={fold} className={className} data-site-menu>
      <summary>{label}</summary>
    </details>
  );
}
