import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import { YOUR_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { removeCardAction, useFirstAction } from "./actions";

export const metadata: Metadata = { title: YOUR_CARDS.title };

export const dynamic = "force-dynamic";

/**
 * "Your cards" (plans/121-saved-cards.md): the cards a person keeps in their account for calls. A card gets here
 * when it is typed for a call; here it can be put first, and removed. Only what Stripe says of a card is shown:
 * its brand, its last four digits and its last month.
 */
export default async function YourCardsPage(props: PageProps<"/account/cards">) {
  const user = await requireUser("/account/cards");
  const notice = readNotice("/account/cards", await props.searchParams);
  const cards = await savedCardsOf(user.id, new Date());

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/account" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Your account
        </Link>
      </p>
      <h1 className="text-2xl font-semibold">{YOUR_CARDS.title}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {cards.length === 0 ? (
        <p className="mt-4 opacity-70">{YOUR_CARDS.none}</p>
      ) : (
        <>
          <p className="mt-4 text-sm opacity-70">{YOUR_CARDS.intro}</p>
          <ul className="mt-4 divide-y divide-neutral-300" data-cards>
            {cards.map((card) => (
              <li key={card.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2" data-card={card.label}>
                <span className="font-medium">{card.label}</span>
                <span className="text-sm opacity-70">{card.expired ? YOUR_CARDS.expired(card.expires) : YOUR_CARDS.expires(card.expires)}</span>
                {card.first ? (
                  <span className="text-sm opacity-70">{YOUR_CARDS.usedFirst}</span>
                ) : (
                  !card.expired && (
                    <form action={useFirstAction}>
                      <input type="hidden" name="cardId" value={card.id} />
                      <button type="submit" className="min-h-11 text-sm underline underline-offset-2">
                        {YOUR_CARDS.useFirst}
                      </button>
                    </form>
                  )
                )}
                <form action={removeCardAction} className="ml-auto">
                  <input type="hidden" name="cardId" value={card.id} />
                  <button type="submit" className="min-h-11 text-sm underline underline-offset-2" aria-label={`${YOUR_CARDS.remove} ${card.label}`}>
                    {YOUR_CARDS.remove}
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
