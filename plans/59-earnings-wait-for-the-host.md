# Earnings wait for the host (a change to plan 46, part 3b)

**Status:** built on 30 November 2026. A plan, written 30 November 2026 by the builder from the
founder's wish of that day. It switches off one rule of plan 46 (part 3b, decision 12) and
changes nothing else.

## For the founder: what this is

Until today, a host who had not collected her earnings for 12 months was sent them anyway: the
app pressed "Collect" for her, took the 25 cents, and wrote to her. You said: "if hosts never
collect the money (what she earned or tips) the money should just sit with us until the host
collects."

That is the rule now. An example: Hana earns $80 in January, tips included, and never presses
"Collect earnings". In March two years later her $80 is still there, under "Your earnings".
On the day she presses, $79.75 is sent: the $80 less the usual 25 cents for a collection.
Nothing is sent before, and nothing is taken from it for waiting.

Two cases still send money without a press, because in both the host can no longer press:

- **She deleted her own account.** The app sends what she left to her payout account by itself,
  without the 25 cents (plan 45, part 19b). Unchanged.
- **You closed her account.** Your "final collection" button on the admin page sends it.
  Unchanged.

One point is new for the lawyer: money that waits with no end date may fall under the law on
unclaimed property. In the United States a state can require money that nobody touched for some
years to be handed over to it. The lawyer has to say what Connect must do (`docs/for-the-lawyer.md`,
section 32).

## What is there today (read in the code on 30 November 2026)

- `src/lib/payments/uncollected.ts` is the helper's daily round. It collects for two kinds of
  host: one with an open account whose last collection is more than 12 months old
  (`UNCOLLECTED_MONTHS`), and one who deleted her own account.
- The draft Host Agreement, section 7.7, says: "If you have not collected for [12] months, we may
  send what is ready to your payout account ourselves."
- Two sentences tell a host about it: the email and message after such a collection ("When that
  happens, Connect starts the collection for you, so that your money does not stay with us"),
  and one line beside her last collection on the website and in the phone apps ("Connect started
  this one for you, because you had not collected for more than 12 months."). The phone apps
  have no words of their own for it: they show what the server sends.
- Nobody has collected for real yet (the payment account is a test account), so no real host was
  ever sent money this way.

## What changes

1. **The helper no longer collects for an open account. (founder)** Its daily round looks only
   at hosts who deleted their own account. The 12 months, and everything that counted them, are
   taken out of the code.
2. **A host who deleted her account, and an account the founder closed: as today. (founder)**
3. **Nothing promises the 12-month send any more. (founder)**
   - Host Agreement draft, section 7.7: the sentence about 12 months is replaced by "While your
     account is open, we do not send them to you ourselves: they wait until you collect them."
   - The line beside an old collection that Connect started, and the message about one, now say
     what happened and add "Connect no longer does this: your earnings now wait until you
     collect them." (These can only still be seen for a collection Connect started before this
     change, which exists only in test databases.)
4. **What was already started is finished. (builder)** A collection the helper started before
   this change is told to the host as before. A try the helper had written down and not run yet
   ends with "nothing", and no collection is made for it.

## Files

- `src/lib/payments/uncollected.ts`: only for a host who deleted her account; the 12-month rule
  removed.
- `src/lib/payments/collect.ts`: the option "only for an open account" (only the 12-month
  collection used it) and the "12 months" side of one question are removed; comments.
- `src/lib/payments/uncollected-words.ts`: the two sentences.
- `src/legal/documents/host-agreement/2026-11-20.ts`: section 7.7.
- Comments only: `worker/closer.ts`, `src/db/schema.ts`, `src/app/host/earnings.tsx`,
  `src/lib/payments/earnings-words.ts`.
- `docs/for-the-lawyer.md` (section 22 rewritten, new section 32), `docs/legal/README.md`,
  `docs/module-record.md`, and a note at decision 12 of `plans/46-part-3-money-owed.md`.

No change to the database, and none to the phone apps' own code.

## How it is checked

- Unit tests (`src/lib/payments/uncollected.test.ts`): the next try for a deleted account is a
  day later; the two sentences say what happened and promise nothing.
- `scripts/payments-check.ts`, journey 29, rewritten: a host with an open account who never
  collects gets no try, no collection and no message after 12 months and after three years, and
  her own press then collects it with the usual charge; an account the founder closed is not
  touched; a try left over from before ends with nothing; a collection Connect had started
  before is still told to her, once.
- `scripts/tip-check.ts`: the check that a collection of nothing but a tip writes nothing to her
  phone now uses such a left-over collection.
- `scripts/app-delete-check.ts`, journeys 9 and 10 (a host who deleted her account is still sent
  what she left): two lines adjusted to the simpler code, nothing else.

The check scripts were updated and not run in this change (the builder was told not to run
them). They have to be run before this is merged.

## Choices that are the builder's, not the founder's

- **The draft Host Agreement was edited in place.** The rule so far was that the drafts in the
  app are not touched and new wording waits in `docs/legal/` for the lawyer, because a new
  version sends every host back to accept again. The founder asked for this sentence to change,
  the app is not live, and no real host has accepted the draft, so the one sentence was changed
  in the draft itself and no new version was made.
- **Section 7.7 also names long-uncollected money beside the law on unclaimed property.** It
  said that money which cannot be sent is dealt with as that law requires. It now says the same
  for money that "stays uncollected for a long time", so that the agreement does not promise a
  wait the law may not allow. The lawyer decides the final words.
- **Old collections keep a true sentence** (change 3, second point), instead of the sentence
  being removed.

## Not in this change

- Anything the law on unclaimed property may ask for (a notice to the host, a report, handing
  money to a state). That waits for the lawyer's answer.
- A reminder to a host who has not collected for a long time. Nobody asked for one.
