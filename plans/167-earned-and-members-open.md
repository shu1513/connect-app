# Plan 167: "$897.75 earned" and "12 members" can be pressed

**Status:** a plan only, written on 23 December 2026 by Fable, from the code on `main` after pull request 590.
Nothing is built. The founder: "just plan it. don't build them yet".

**It waits for plan 161, part 7.** Another session is building "Your customers" on "Insights" right now
(worktree `plan-161-8f4b46`, not merged yet). It changes the very files this plan needs
(`src/lib/home/earned-all-time.ts`, `src/lib/posts/results.ts`, `src/lib/posts/words.ts`,
`src/lib/app-door/insights.ts` and `types.ts`, the apps' Insights screen and its rules). The founder: "there is
another session that is working on insights right now. I don't want the over lap causing chaos". So this pull
request adds this one file and nothing else, and the build starts only after part 7 is merged, on top of it.

## What the founder asked for

> "Maybe the person's profile page would have revenue (where there is a revenue break down) or/and my members
> (where the host sees all her members, if this user is a host). what do you think? having members on its own
> tab seems too much because usually the host doesn't need to interact to adjust memberships of each member"

Fable answered: no tab of its own, and not on "Your account" (its part "Memberships" means the memberships she
pays for as a customer) nor on her public page (customers see that page). Both belong to the line that plan
161, part 6 put over her graph, on her Home page and on "Insights":

> **9 hours 30 minutes** talked · **$897.75** earned · **12** members · **$480.00** a month ⓘ

Today only the "i" can be pressed. The founder asked whether her members would be "tucked away" there; the line
is on her Home page, so the list is one press from Home. Then:

> "but don't underline the "12 members" or "$412.50 earned" I think. just plan it. don't build them yet"

## For the founder: what changes

Maya is a host. Sam is one of her members.

- **The line looks exactly as it does today.** No underline, no new word, no new button (the founder).
- **Maya presses "$897.75 earned".** A small box opens, headed **"Earned · last 30 days"** (28 until 24 December 2026; it follows the graph: plans/161, "30 days in place of 28"), with one short line
  for each kind of money she received in those days:

  > Calls **$520.00**
  > Memberships **$300.25**
  > Tips **$45.00**
  > Your project **$32.50**

  The lines add up to the number she pressed. A kind with nothing is left out: never "Tips $0.00". It is the
  same kind of box the "i" opens, and it closes the same way.
- **Maya presses "12 members" (or "$480.00 a month").** A plain page opens, **"Your members"**, with the same
  two numbers at its top and one short row for each member:

  > **12** members · **$480.00** a month
  > Sam Lee · Member since Oct 3 · $40.00 a month
  > Ana Ruiz · Member since Nov 12 · $60.00 a month

  No buttons on the rows. A press on Sam's name opens the page about Sam that exists today (plan 164), where
  the steps for his membership already are. The rows add up to "$480.00 a month".
- **"talked" stays plain text.** The "i" opens its box as today.
- **On her Home page and on "Insights"**, because both draw this line from one piece.
- **The phone apps** do the same: the box is the phone's own box, the members are a small screen.

## The founder's decisions (23 December 2026)

- Her members get no tab of their own.
- The two parts of the line are not underlined.
- A plan only for now; nothing is built while the other session works on "Insights".

## The box in the phone apps: one line "Other"

Two things are not named in the phone apps today. Neither is a rule of Apple or Google about showing a host her
own earnings; both are Connect's own:

- **Her project**: the founder's rule ("leave the host's project and all its related things out of the apps, so
  we keep the 4.9%").
- **A tip**, only while the founder's switch "tips in the apps" is off.

The total "$897.75 earned" already holds that money there, unnamed. So the box in the apps says "Calls",
"Memberships" (while the apps show memberships), "Tips" (while tips are on for the apps), and everything that is
not named there together in one line **"Other"**, so the lines still add up. The apps already do this in one
place: a host's earnings there call such money "other earnings" (`src/lib/app-door/earnings-shown.ts`). Asked of
the founder and not answered when this was written; Astra recommends it too. Fable's choice until he says
otherwise. (The other way: no box in the apps whenever a part of the money cannot be named.)

## What the stores' rules say about a tip (read on 23 December 2026)

Fable first told the founder that "the app-store rule" keeps a tip from being named, and gave Insight Timer
(2024: Apple took 30% of tips at classes) as the reason. The founder: "I think you are wrong ... because it is
for multiple people. our app is one on one. check again the rules deeply". Read again on Apple's and Google's
own pages, the founder is right:

- **Apple, 3.1.3(d)** (guidelines last updated 16 October 2026): "real-time person-to-person services between
  two individuals" may use "purchase methods other than in-app purchase"; "One-to-few and one-to-many real-time
  services must use in-app purchase." Connect's calls are one-to-one and live, which is why a call's price is
  free of Apple's cut. Insight Timer's tips were at live classes and on recordings, for many people at once;
  Apple left the tips from a teacher's own profile free.
- **Apple, 3.2.1(vii)**, the gift rule: a gift between two people needs no in-app purchase when it is optional
  and "100% of the funds go to the receiver"; but "a gift that is connected to ... receiving digital content or
  services must use in-app purchase". Read word for word, that sentence has no exception for a one-to-one
  service. No decision of Apple's about a tip after a one-to-one call was found, either way.
- **Google Play** says both things plainly in its own answers: a "1:1 online paid service" between two
  individuals that is not recorded needs no Play billing; and a tip is a "peer-to-peer payment", free of Play
  billing, when "100% of the tip ... goes to the creator" and it buys no digital content.
- **What follows.** A tip after a call stands on the one-to-one rule (more money for a one-to-one live
  service), not on the gift rule. The gift rule would not fit anyway since plan 117: the card fee comes out of
  the tip, so the host does not get 100%. What is left is small: one reviewer at Apple could read 3.2.1(vii)
  word for word and turn an app update down. That costs a delay and no money, and the switch "tips in the apps"
  takes tips out again without a new app version. Her project is a different matter (not a live one-to-one
  service), so the founder's rule for it stands.
- A question for the lawyer comes out of this (does a tip after a one-to-one call fall under 3.1.3(d)?). It is
  written here and not yet in `docs/for-the-lawyer.md`, which the other session is changing; it goes there with
  the build.

## My choices, not the founder's (each can be changed in one place)

- **Which money is which** follows her yearly statement, which already sorts every payment into four kinds
  (`Source` in `src/lib/payments/statement.ts`): "Calls" is a call paid by card; "Memberships" is everything
  that came out of a member's month (a member's call, unused time that ran out, a month charged in her own
  name); "Tips"; "Your project". So the box and the statement can never sort a payment differently.
- The box shows her share after the fees and after refunds, by the very rule of the number she pressed
  (`earnedOnDays`): no fee lines, no "before fees" amounts. The yearly statement has those.
- With only one kind of money the box still opens, with its one line ("Calls $897.75").
- "$480.00 a month" opens the members page too: the two numbers belong together, and without an underline a
  wider place to press helps.
- **Who is on the members page:** exactly the memberships the number counts (status "active", as in plan 161,
  part 6), each with the monthly amount that part adds up. Someone who is not a running member (an invitation,
  a member at the card step, one whose payment failed) is not there; "Your members" on Hosting still shows
  everyone whose membership has not ended, with its buttons (plan 138). The graph's line and the page work the
  amount out with one shared piece (a member's own time and price together, else the month's), and the page's
  top line is added up from its own rows, so the two can never disagree.
- The member who has been with her longest stands first.
- A name is said as "People you have talked to" says it, not as Hosting does (Astra: Hosting reads the
  account's name as it is, which can be an email address): the host name of someone who was her host too, never
  an email address, and "A member" where there is no name to show (`shownName` in
  `src/lib/people/people-words.ts`). On the website and in the apps alike.
- A name can be pressed only where there is a page about that person, by plan 164's own rule; otherwise it is
  plain text and the row stays. (A member can have no such page: someone who joined after leaving a first call
  early, a block, a closed account.) Astra would leave the links out of a first version to keep it small; kept,
  because the founder was told a name opens that person's page and part 7's list does the same with the same
  rule. In the apps a name opens "People you have talked to" at that person (`contactKey`).
- No sentence that explains anything on the page or in the box.
- Although they are not underlined, the two parts are real buttons and links: the pointer turns into a hand
  over them, the keyboard reaches them, and a screen reader is told what a press does ("Earned, $897.75: where
  it came from", "12 members: your members").
- In the apps her members can be pressed only while the apps show memberships at all (the line leaves them out
  otherwise, as today).

## How it is built (when the founder says so, after plan 161 part 7 is merged)

Two pull requests, the website first. No database change, no new tracking, no email.

**Piece 1, the website.**

- `src/lib/home/earned-all-time.ts`: each of her payments is already found once, in one of three ways (by its
  call, its membership month, its contribution). Each gets its kind there (`payments.kind` and the
  contribution's kind, as the statement reads them), and `earnedOnDays` also answers the sum per kind, from the
  same one look at the database, so the kinds add up to the total by construction. A payment with a refund
  keeps its kind, and its share after the refund is worked out for that one payment before anything is added
  up, as today. Only the statement's way of sorting is used, not its amounts (those are what customers paid,
  before fees). Part 7 will have moved that reading into a helper of its own (`hersOf`); build on it.
- `src/lib/posts/results.ts`: `PostResults` carries the lines of the box beside `totals`; nothing is read
  twice. `src/lib/posts/words.ts`: the four words and the box's heading.
- `src/components/insights-graph.tsx` (`InsightsTotals`): "earned" becomes a button that opens the box;
  "members" and "a month" become links to the new page. The box is the dialog of
  `src/components/insights-about.tsx`, made to serve both.
- A new page `/host/members` and its reading beside `membersOfHost` (`src/lib/membership/access.ts`), signed-in
  host only, her own members only: nothing in the address chooses a host.
- Checked by unit tests and `scripts/post-results-check.ts` (each kind alone; all four; two part refunds whose
  cents round, and a whole refund; a member's call under "Memberships"; the lines add up to "earned" on three
  clocks; nothing at all), a check of the members page (the rows are the counted memberships and add up to "a
  month"; a member without a page about them is a row with no link; another host's members never),
  `scripts/home-check.ts`, and a look at both in a hidden Chrome at phone and computer width.

**Piece 2, the phone apps.**

- `src/lib/app-door/insights.ts` and `types.ts`: a part of the line may carry what a press opens: the box's
  heading and lines, or the mark that opens the members screen. Both are extra, optional fields: a copy of the
  app from before this piece ignores them and shows the line as today (its reading takes more fields than
  `amount` and `word`, `mobile/src/lib/insights-rules.ts`), and the new app works without them.
- "Other" is added up on the server, by the apps' own switches (`switchesForApps`): the app is sent that one
  amount and nothing about what is in it (no kinds, no single amounts, no counts, no links).
- A new address under `/api/app` for her members (listed in `src/lib/app-door/addresses.ts`), a new screen, and
  the rules file that reads the answer.
- Checked by the apps' unit tests, `scripts/app-posts-check.ts` (the box with tips and memberships on and off
  for the apps; its looks that compare a whole answer are brought up to date), `scripts/app-sweep-check.ts`
  (the apps still learn nothing about a tip while tips are off for them, and nothing about a project ever:
  with a tip and a project payment that really fall inside the graph's days, since the sweep's own payments
  are moved 72 hours on; the new address is added to the sweep), a bundle of the app, and a walk on the iPhone
  simulator and the Android test phone.

## Astra's read of this plan (GPT-6.3 Astra, high, 23 December 2026)

"Ready with changes": seven points, six taken into the text above. Taken: a member's name by the people list's
rule, never an email address; "Other" in the apps, added up on the server, with a real hidden payment in the
check; what Hosting's list holds was said wrongly (it leaves ended memberships out); one shared piece for a
member's monthly amount; a member without a page about them keeps the row and loses the link, with a check;
refunds worked out per payment, with two rounding cases in the check; the extra fields for the apps optional
both ways; the "i" stays pressable (a slip in the wording). Confirmed by Astra against the code: the four kinds
can be told apart exactly as the yearly statement does, and they add up after refunds. Not taken: leaving the
links on members' names out of a first version (see "My choices").

## What is not built, and why (kept up to date)

- **Everything**, until the founder says "build": this is a plan only, and the other session's part 7 must be
  merged first.
- No box for "talked" (part 7's "Your customers" says who she talked with and for how long).
- No link from the box to the yearly statement, no other length than the graph's 30 days, no graph of the
  kinds over time, no comparison with the 30 days before.
- No change to "Your members" on Hosting, to the people list or to "Your account".
- No search, pages or sorting on the members page: it is one short row per member.
- No photo beside a member's name.

## For the lawyer

Nothing new from the feature itself. A host sees her own money, sorted as her yearly statement already sorts
it, and her own members, whom "Your members" on Hosting already names. Nobody else sees either, nothing new is
stored, and no email is sent. One question came up beside it, about a tip in the phone apps (see "What the
stores' rules say about a tip"); it goes into `docs/for-the-lawyer.md` with the build, because the other
session is changing that file now.
