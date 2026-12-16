import type { HostHeading } from "@/lib/profiles/host-page-words";

/**
 * Under the title of the pages where a customer calls now, books a kept time or books as a member: the account
 * the host proved first ("YouTube @mayacooks"), so that two hosts who typed the same name can still be told
 * apart at the last step (plans/62-stand-in-hosts.md, decision 28). The title above it already says her name, so
 * the name is not written a second time (15 December 2026). Nothing for a host whose accounts may not be shown
 * here (a page hidden from the public, opened by a member).
 */
export function BookingHeading({ heading }: { heading: HostHeading }) {
  if (!heading.below) return null;
  return (
    <p className="mt-1 text-sm text-[#57534e]" data-host-account>
      {heading.below}
    </p>
  );
}
