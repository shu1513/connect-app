import { typedHeading } from "@/lib/profiles/heading";
import { searchHosts } from "@/lib/profiles/search";
import { SEARCH } from "@/lib/profiles/search-rules";
import { getUser } from "@/lib/session";

export type SearchSuggestion = { handle: string; name: string; main: string; below: string | null; photoId: string | null };

/**
 * The few hosts shown under the search box while someone types. The same search as the search page,
 * with the same rules about who can be found (a block in either direction hides them), only fewer.
 * Open to anyone, like the search page.
 */
export async function GET(request: Request) {
  const typed = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 200);
  const viewer = await getUser();
  // The whole search, then its first few: so the list is always the top of what the search page would show.
  const found = await searchHosts(typed, viewer?.id ?? null, new Date());
  const hosts: SearchSuggestion[] = found.slice(0, SEARCH.suggestions).map((host) => {
    // What the typed words found leads: the account ("YouTube @mayacooks") for a handle, her name for a name (the founder, 15 December 2026).
    const heading = typedHeading(host.displayName, host.socials, typed);
    return { handle: host.handle, name: host.displayName, main: heading.main, below: heading.below, photoId: host.photoId };
  });
  return Response.json({ hosts }, { headers: { "cache-control": "no-store" } });
}
