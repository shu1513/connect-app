import type { HostHeading } from "@/lib/profiles/host-page-words";

/**
 * The heading on the pages where a customer asks, calls now or books as a member
 * (plans/62-stand-in-hosts.md, decision 28): the host's confirmed account as the big line and the
 * name she typed below it, so that two hosts who typed the same name can still be told apart at
 * the last step. Nothing for a host whose accounts may not be shown here (a page hidden from the
 * public, opened by a member): the page's own title already carries her typed name.
 */
export function BookingHeading({ heading }: { heading: HostHeading }) {
  if (!heading.below) return null;
  return (
    <p className="mt-4" data-host-heading>
      <span className="block text-lg font-semibold">{heading.main}</span>
      <span className="block text-sm opacity-70">{heading.below}</span>
    </p>
  );
}
