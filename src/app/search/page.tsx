import type { Metadata } from "next";
import { HostCard } from "@/components/host-card";
import { searchHosts } from "@/lib/profiles/search";
import { SEARCH, searchTerms } from "@/lib/profiles/search-rules";
import { getUser } from "@/lib/session";
import { SearchBox } from "@/components/search-box";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";

export const dynamic = "force-dynamic";

/** A list of results for typed words is no page for a search engine to list (plans/165-found-by-google-and-ai.md, rule 15); the empty search page may be. */
export async function generateMetadata(props: PageProps<"/search">): Promise<Metadata> {
  const { q } = await props.searchParams;
  return q === undefined ? { title: "Find a host" } : { title: "Find a host", robots: { index: false, follow: true } };
}

/** Finding a host by name, handle or confirmed social media name. Open to anyone, like the host pages. */
export default async function SearchPage(props: PageProps<"/search">) {
  const { q } = await props.searchParams;
  const typed = typeof q === "string" ? q.slice(0, 200) : "";
  const viewer = await getUser();
  const searched = searchTerms(typed) !== null;
  const results = searched ? await searchHosts(typed, viewer?.id ?? null, new Date()) : [];

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className={warm.title}>Find a host</h1>
      <SearchBox key={typed} typed={typed} min={SEARCH.min} max={SEARCH.max} />

      {typed !== "" && !searched && <p className="mt-6 text-sm opacity-70">Type at least {SEARCH.min} letters or numbers.</p>}
      {searched && results.length === 0 && <p className="mt-6 text-sm opacity-70">Nobody found. Check the spelling, or try their handle or social media name.</p>}

      {results.length > 0 && (
        <ul className="mt-8 space-y-4">
          {results.map((host) => (
            <HostCard key={host.handle} host={host} />
          ))}
        </ul>
      )}
      {results.length === SEARCH.results && <p className="mt-4 text-sm opacity-70">Showing the {SEARCH.results} best matches. Type more to narrow it down.</p>}
    </SitePage>
  );
}
