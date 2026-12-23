import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/profiles/host-page";

/**
 * The robots file, at /robots.txt (plans/165-found-by-google-and-ai.md, rules 17 and 18): everyone may read the
 * pages, nobody need read the addresses the phone apps and the server talk through, and here is the list of
 * pages. Nobody is named: search engines and AI readers of every kind are let in, as they were with no file at all
 * (the founder's decision M3). A host's photo and her card's picture are not under `/api/`.
 *
 * Made when asked for, so that the address of the list is the site's own address where the app runs, and not
 * whatever stood in the settings while it was built.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${siteAddress()}/sitemap.xml` };
}
