import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import { cardLine } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { removeCardAction, useFirstAction } from "./actions";

/** The name of the browser's tab, in the reader's language. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "cards").title };
}

export const dynamic = "force-dynamic";

/**
 * "My cards" (plans/121-saved-cards.md): the cards a person keeps in their account for calls. A card gets here
 * when it is typed for a call; here it can be put first, and removed. Only what Stripe says of a card is shown:
 * its brand, its last four digits and its last month.
 *
 * Every sentence is said in the reader's language (plans/171, piece 2h): the page's own (the area "cards") and each
 * card's name (the area "small"). A notice arrives already said (./actions.ts).
 */
export default async function YourCardsPage(props: PageProps<"/account/cards">) {
  const user = await requireUser("/account/cards");
  const notice = readNotice("/account/cards", await props.searchParams);
  const language = await viewerLanguage();
  const said = words(language, "cards");
  const cards = await savedCardsOf(user.id, new Date(), language);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/account" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.backToAccount}
        </Link>
      </p>
      <h1 className="text-2xl font-semibold">{said.title}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {cards.length === 0 ? (
        <p className="mt-4 opacity-70">{said.none}</p>
      ) : (
        <>
          <p className="mt-4 text-sm opacity-70">{said.intro}</p>
          <ul className="mt-4 divide-y divide-neutral-300" data-cards>
            {cards.map((card) => (
              <li key={card.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2" data-card={card.label}>
                <span className="font-medium">{card.label}</span>
                <span className="text-sm opacity-70">{cardLine(said, card, language)}</span>
                {card.first ? (
                  <span className="text-sm opacity-70">{said.usedFirst}</span>
                ) : (
                  !card.expired && (
                    <form action={useFirstAction}>
                      <input type="hidden" name="cardId" value={card.id} />
                      <button type="submit" className="min-h-11 text-sm underline underline-offset-2">
                        {said.useFirst}
                      </button>
                    </form>
                  )
                )}
                <form action={removeCardAction} className="ms-auto">
                  <input type="hidden" name="cardId" value={card.id} />
                  <button type="submit" className="min-h-11 text-sm underline underline-offset-2" aria-label={say(said.removeNamed, { card: card.label }, language)}>
                    {said.remove}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </SitePage>
  );
}
