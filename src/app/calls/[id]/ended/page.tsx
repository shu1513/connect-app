import { redirect } from "next/navigation";

/**
 * The address of the screen that stood here after "End call now": who ended the call, and "Report", "Block" and
 * "Neither" (plans/51-end-call-now.md, decision 19). There is one page after a call now, the call's own
 * (plans/153-after-a-call-less-to-read.md; the founder, 20 December 2026: "instead of 'The call has ended', maybe we
 * just have a rating screen"). A link kept from before leads there, and that page asks who is reading.
 */
export default async function EndedPage(props: PageProps<"/calls/[id]/ended">) {
  const { id } = await props.params;
  redirect(`/calls/${id}/results`);
}
