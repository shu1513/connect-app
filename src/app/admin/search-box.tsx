"use client";

import Link from "next/link";
import { useActionState } from "react";
import { personAddress } from "@/lib/admin/search-rules";
import { SEARCH_WORDS_SAID, standingWords } from "@/lib/admin/words";
import { searchAction, type SearchState } from "./search-actions";

const START: SearchState = { asked: 0, said: null, lines: [] };

/**
 * The search box on every admin page (plans/178-admin-for-a-support-team.md, part 1). The people found are drawn
 * under the box, one line each; a line opens that person's page. What is typed is sent in the form, never in the
 * page's address.
 */
export function AdminSearch() {
  const [state, formAction, pending] = useActionState<SearchState, FormData>(searchAction, START);
  return (
    <div className="mb-6 text-sm" data-admin-search data-asked={state.asked}>
      <form action={formAction} className="flex flex-wrap items-center gap-2" role="search">
        <input
          name="q"
          type="search"
          aria-label={SEARCH_WORDS_SAID.label}
          placeholder={SEARCH_WORDS_SAID.hint}
          maxLength={100}
          autoComplete="off"
          className="min-h-11 w-full max-w-md flex-1 rounded border border-neutral-400 bg-transparent px-3 py-1.5"
        />
        <button type="submit" disabled={pending} className="rounded border border-neutral-500 px-3 py-1.5">
          {pending ? SEARCH_WORDS_SAID.searching : SEARCH_WORDS_SAID.button}
        </button>
      </form>
      {state.lines.length > 0 && (
        <ul className="mt-2 divide-y divide-neutral-300/40 rounded border border-neutral-400" data-admin-search-found={state.lines.length}>
          {state.lines.map((line) => (
            <li key={line.id}>
              <Link href={personAddress(line.id) ?? "/admin/people"} className="flex min-h-11 flex-wrap items-center gap-x-3 px-3 py-1.5 hover:underline">
                <span className="font-medium">{line.name}</span>
                <span className="opacity-70">{line.email}</span>
                {line.handle && <span className="opacity-70">@{line.handle}</span>}
                <span className="ml-auto opacity-70">{standingWords(line)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {state.said && (
        <p role="status" className="mt-2 opacity-80" data-admin-search-said>
          {state.said}
        </p>
      )}
    </div>
  );
}
