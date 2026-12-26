"use server";

import { redirect } from "next/navigation";
import { reportExists, searchPeople, whereIdLeads, type PersonLine } from "@/lib/admin/people";
import { readAsked } from "@/lib/admin/search-rules";
import { SEARCH_WORDS_SAID } from "@/lib/admin/words";
import { errorSummary } from "@/lib/email";
import { requireAdmin } from "@/lib/session";

/** What the search box shows under itself. `asked` counts the searches, so the box can tell a new answer from the last one. */
export type SearchState = { asked: number; said: string | null; lines: PersonLine[] };

/**
 * The admin search box (plans/178-admin-for-a-support-team.md, part 1). What was typed comes here in the form and
 * the people come back to the box: a name or an email address never goes into a web address. A report's number or a
 * call's id leads straight to that report or call.
 */
export async function searchAction(state: SearchState, formData: FormData): Promise<SearchState> {
  await requireAdmin();
  const asked = readAsked(String(formData.get("q") ?? ""));
  const answer = (said: string | null, lines: PersonLine[] = []): SearchState => ({ asked: state.asked + 1, said, lines });
  if (asked.kind === "nothing") return answer(null);
  if (asked.kind === "short") return answer(SEARCH_WORDS_SAID.short);
  let leadsTo: string | null = null;
  try {
    if (asked.kind === "report") {
      if (!(await reportExists(asked.number))) return answer(SEARCH_WORDS_SAID.noReport);
      leadsTo = `/admin/reports?find=${asked.number}#find-a-report`;
    } else if (asked.kind === "id") {
      leadsTo = await whereIdLeads(asked.id);
      if (!leadsTo) return answer(SEARCH_WORDS_SAID.noId);
    } else {
      const found = await searchPeople(asked);
      return answer(found.lines.length === 0 ? SEARCH_WORDS_SAID.none : found.more ? SEARCH_WORDS_SAID.more : null, found.lines);
    }
  } catch (error) {
    // Never the error itself: a database error carries the statement's values, here what was typed.
    console.error(`[admin] a search failed (${errorSummary(error)})`);
    return answer("Something went wrong. Please try again.");
  }
  redirect(leadsTo);
}
