import { hostHeading } from "@/lib/profiles/heading";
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
  const found = await searchHosts(typed, viewer?.id ?? null, new Date(), SEARCH.suggestions);
  const hosts: SearchSuggestion[] = found.map((host) => {
    const heading = hostHeading(host.displayName, host.socials[0]);
    return { handle: host.handle, name: host.displayName, main: heading.main, below: heading.below, photoId: host.photoId };
  });
  return Response.json({ hosts }, { headers: { "cache-control": "no-store" } });
}
