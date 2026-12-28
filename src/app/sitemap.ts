import type { MetadataRoute } from "next";
import { BECOME_PATH } from "@/lib/profiles/become-words";
import { hostPageAddress, siteAddress } from "@/lib/profiles/host-page";
import { findableHandles } from "@/lib/profiles/search";

/**
 * The list of pages for search engines and AI readers, at /sitemap.xml (plans/165-found-by-google-and-ai.md,
 * rules 1 and 16): the home page, "Become a host", and the page of every host a person who is not signed in can
 * find in our own search. No dates and no ranks are given: we hold none that would be true.
 *
 * Made afresh each time it is asked for, never kept (the framework would otherwise keep the list it made when the
 * app was built): a host who hides her page is gone from the next list.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = siteAddress();
  const hosts = await findableHandles();
  return [{ url: site }, { url: `${site}${BECOME_PATH}` }, ...hosts.map((handle) => ({ url: hostPageAddress(handle) }))];
}
