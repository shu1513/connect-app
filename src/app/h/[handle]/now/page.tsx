import { redirect } from "next/navigation";

/**
 * "Call now" had a page of its own here. It is a box on the host's page now, under "Available now"
 * (plans/151-call-now-starts-at-accept.md, part 5); this address leads to it, for a link that is still around.
 * The length a person chose (a host who does not charge) comes along.
 */
export default async function CallNowPage(props: PageProps<"/h/[handle]/now">) {
  const { handle } = await props.params;
  const { length } = await props.searchParams;
  const kept = typeof length === "string" && /^\d{1,3}$/.test(length) ? `&length=${length}` : "";
  redirect(`/h/${encodeURIComponent(handle)}?call=now${kept}#call-now`);
}
