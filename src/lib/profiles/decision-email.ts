/**
 * The words of the email a host gets when their page goes live (by itself, or by staff) or when staff decline or suspend it. Kept apart
 * from the sending (see emails.ts) so they can be read and tested on their own.
 */
import { SUPPORT_EMAIL } from "@/lib/terms";
import { APP_NAME } from "@/lib/home/app-name";

export function profileDecisionEmail(
  decision: "approved" | "declined" | "suspended",
  host: { name: string; handle: string; hidden?: boolean },
  url: string,
  /** Why the page was declined or suspended: the rule and the facts (plans/46, decision 11). The Host Agreement promises it (17.4). */
  reason: string | null = null,
): { subject: string; text: string } {
  const hosting = `${url}/host`;
  const why = reason ? ["", "The reason:", "", reason] : [];
  const said = {
    approved: {
      subject: `Your ${APP_NAME} page is approved`,
      lines: [
        host.hidden
          ? "Your host profile is approved. Your page is hidden by you at the moment; you can show it again on your Hosting page."
          : `Your host page is approved and public: ${url}/h/${host.handle}`,
        "",
        "People can ask you for a call once your hours are set on your calendar and, if you charge for calls, once your payouts are set up. Your Hosting page shows what is left to do:",
        hosting,
      ],
    },
    declined: {
      subject: `Your ${APP_NAME} host profile was not approved`,
      lines: [
        "Your host profile was not approved. Your page is not public.",
        ...why,
        "",
        // A declined page stays declined until staff change it (plans/62-stand-in-hosts.md, decision 26): no "change it and we look again".
        `If you think this is a mistake, write to ${SUPPORT_EMAIL} and say what you want looked at again. A person reads it.`,
      ],
    },
    suspended: {
      subject: `Your ${APP_NAME} host page has been suspended`,
      lines: [
        "Your host page has been suspended and is no longer public. Requests that are waiting for your answer are being ended, and your upcoming calls are being cancelled at no charge to your customers.",
        ...why,
        "",
        `If you think this is a mistake, write to ${SUPPORT_EMAIL} and say what you want looked at again. A person reads it.`,
      ],
    },
  }[decision];
  return { subject: said.subject, text: [`Hi ${host.name},`, "", ...said.lines, "", `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`].join("\n") };
}
