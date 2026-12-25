"use client";

import Link from "next/link";
import { pageSaid } from "@/lib/home/people-words";
import { personPage } from "@/lib/home/we-talked";
import { useNotesSaid } from "./notes-said";
import { usePageLanguage } from "./page-language";

/**
 * The link to the page about one person, beside a call: "Sam's page" (plans/164-we-talked.md, rule 19), in the
 * page's language (plans/171, piece 3t). `newTab`: the page she is on stays open.
 */
export function PersonPageLink({ personId, name, newTab = false }: { personId: string; name: string; newTab?: boolean }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  return (
    <p>
      <Link href={personPage(personId)} target={newTab ? "_blank" : undefined} className="inline-flex min-h-11 items-center underline underline-offset-2" data-person-page={personId}>
        {pageSaid(said.people, name, language)}
      </Link>
    </p>
  );
}
