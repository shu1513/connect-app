import { redirect } from "next/navigation";

/**
 * The host's "Available now" page is gone (plans/89-available-now-everywhere.md, decision 12): the slide stands in
 * the top bar of every page, and a request pops out wherever she is. Its address is still in old emails and
 * bookmarks, and leads to the home page.
 */
export default function HostNowPage() {
  redirect("/");
}
