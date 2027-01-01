import type { ReactNode } from "react";
import { MembershipFields } from "@/app/host/membership-fields";
import type { Language } from "@/lib/home/languages";
import { moneyMark } from "@/lib/home/money";
import type { FirstMembershipForm } from "@/lib/membership/first-membership";
import { MEMBERSHIP_TIMES } from "@/lib/membership/host-page";
import { hostSaidIn } from "@/lib/membership/host-said";
import { afterCallMemberStep, firstMembershipAt, type AfterCallMemberStep } from "@/lib/membership/row-address";
import { words } from "@/words/areas";
import { CreateMembershipAsk } from "./create-membership-ask";
import { MemberHoursBox } from "./member-hours-box";

/** What a page's address says of the box: open, or open with her calendar over it (null: shut); and what stands in its fields. */
export type FirstMembershipShown = { step: AfterCallMemberStep | null; fields: { price: string; minutes: number } };

/** What she typed travels in the address, as on her Hosting row; without it the fields hold what the row's form would. */
export function firstMembershipShown(first: FirstMembershipForm, query: { member?: unknown; memberPrice?: unknown; memberMinutes?: unknown }): FirstMembershipShown {
  const step = afterCallMemberStep(query.member);
  const minutes = Number(typeof query.memberMinutes === "string" ? query.memberMinutes : "");
  return { step, fields: { price: typeof query.memberPrice === "string" && step ? query.memberPrice : first.page.form.price, minutes: step && MEMBERSHIP_TIMES.includes(minutes) ? minutes : first.page.form.minutes } };
}

/**
 * The way to a first membership, for a host who has none (plans/199-first-membership-after-a-call.md; the founder,
 * 31 December 2026): one button, which opens the form of her membership where it stands. The fields are her Hosting
 * row's own, with "Add members-only hours". On the page after a call and on the page about a person.
 *
 * `page`: the address of the page it stands on, without a question mark. `action` saves it and `hoursAction` opens
 * her calendar, both with `hidden` (who or which call, and whose tab this is). `problem`: why nothing was saved.
 */
export function FirstMembershipBox(props: { language: Language; first: FirstMembershipForm; shown: FirstMembershipShown; page: string; action: (formData: FormData) => void | Promise<void>; hoursAction: (formData: FormData) => void | Promise<void>; hidden: Record<string, string>; button: string; buttonClass: string; problem: string | null }): ReactNode {
  const { language, first, shown } = props;
  const said = hostSaidIn(language);
  return (
    <CreateMembershipAsk
      action={props.action}
      fields={props.hidden}
      said={{ button: props.button, title: said.myMembership, create: said.formCreate, notNow: words(language, "app").notNow }}
      openHref={firstMembershipAt(props.page, null, "open")}
      closeHref={props.page}
      startOpen={shown.step !== null}
      problem={shown.step ? props.problem : null}
      buttonClass={props.buttonClass}
    >
      <MembershipFields said={said} language={language} sign={moneyMark(first.page.currency).trim()} currency={first.page.currency} regular={first.regularPricePer15Cents} fields={shown.fields} />
      {/* The way to hours for members only, before she offers (the founder: it belongs in this box too). It carries what she typed, and saves nothing. */}
      {first.page.memberHours && (
        <p className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1" data-membership-hours>
          <button type="submit" formAction={props.hoursAction} formNoValidate className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {said.memberHoursAdd}
          </button>
          {first.page.memberHours.weeklyMinutes > 0 && <span>{said.memberHoursNow(first.page.memberHours.weeklyMinutes)}</span>}
        </p>
      )}
    </CreateMembershipAsk>
  );
}

/** Her calendar over that page, when its address asks for it: closing it leads back to the open box, with what she typed. */
export function FirstMembershipHours({ user, now, first, shown, page }: { user: { id: string; timeZone: string | null }; now: Date; first: FirstMembershipForm; shown: FirstMembershipShown; page: string }): ReactNode {
  if (shown.step !== "hours" || !first.page.memberHours) return null;
  return <MemberHoursBox user={user} now={now} backTo={firstMembershipAt(page, { price: shown.fields.price, minutes: String(shown.fields.minutes) }, "open")} />;
}
