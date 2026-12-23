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
- **Maya presses "$897.75 earned".** A small box opens, headed **"Earned · last 28 days"**, with one short line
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
- **"talked" stays plain text**, and so does the "i".
- **On her Home page and on "Insights"**, because both draw this line from one piece.
- **The phone apps** do the same: the box is the phone's own box, the members are a small screen.

## The founder's decisions (23 December 2026)

- Her members get no tab of their own.
- The two parts of the line are not underlined.
- A plan only for now; nothing is built while the other session works on "Insights".

## One question only the founder can answer

**In the phone apps, a tip and her project may not be named** (the app-store rule: nothing about a project or a
contribution in the apps, and a tip only while tips are switched on for the apps). The total "$897.75 earned"
already holds that money there, unnamed. For the box in the apps Fable recommends: "Calls", "Memberships" (while
the apps show memberships), "Tips" (while tips are on for the apps), and everything that may not be named there
together in one line **"Other"**, so the lines still add up. The other way is to leave the box out of the apps
whenever a part of the money cannot be named. Which one?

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
  part 6), each with the monthly amount that part adds up. An invitation, a member at the card step, a paused
  or an ended one is not there; "Your members" on Hosting still shows those, with its buttons (plan 138).
- The member who has been with her longest stands first.
- A name is said as "Your members" on Hosting says it ("A member" where the name cannot be read any more). It
  can be pressed only where there is a page about that person, by plan 164's own rule; otherwise it is plain
  text. In the apps a name goes through the apps' one rule for names.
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
  same one look at the database, so the kinds add up to the total by construction. Part 7 will have moved that
  reading into a helper of its own (`hersOf`); build on it.
- `src/lib/posts/results.ts`: `PostResults` carries the lines of the box beside `totals`; nothing is read
  twice. `src/lib/posts/words.ts`: the four words and the box's heading.
- `src/components/insights-graph.tsx` (`InsightsTotals`): "earned" becomes a button that opens the box;
  "members" and "a month" become links to the new page. The box is the dialog of
  `src/components/insights-about.tsx`, made to serve both.
- A new page `/host/members` and its reading beside `membersOfHost` (`src/lib/membership/access.ts`), signed-in
  host only, her own members only: nothing in the address chooses a host.
- Checked by unit tests and `scripts/post-results-check.ts` (each kind alone; all four; a refund; a member's
  call under "Memberships"; the lines add up to "earned" on three clocks; nothing at all), a check of the
  members page (the rows are the counted memberships and add up to "a month"; another host's members never),
  `scripts/home-check.ts`, and a look at both in a hidden Chrome at phone and computer width.

**Piece 2, the phone apps.**

- `src/lib/app-door/insights.ts` and `types.ts`: a part of the line may carry what a press opens: the box's
  heading and lines, or the mark that opens the members screen. A copy of the app from before this piece
  ignores both and shows the line as today.
- A new address under `/api/app` for her members, a new screen, and the rules file that reads the answer.
- Checked by the apps' unit tests, `scripts/app-posts-check.ts` (the box with tips and memberships on and off
  for the apps), `scripts/app-sweep-check.ts` (the apps still learn nothing about a tip while tips are off for
  them, and nothing about a project ever), a bundle of the app, and a walk on the iPhone simulator and the
  Android test phone.

## What is not built, and why (kept up to date)

- **Everything**, until the founder says "build": this is a plan only, and the other session's part 7 must be
  merged first.
- No box for "talked" (part 7's "Your customers" says who she talked with and for how long).
- No link from the box to the yearly statement, no other length than the graph's 28 days, no graph of the
  kinds over time, no comparison with the 28 days before.
- No change to "Your members" on Hosting, to the people list or to "Your account".
- No search, pages or sorting on the members page: it is one short row per member.
- No photo beside a member's name.

## For the lawyer

Nothing new. A host sees her own money, sorted as her yearly statement already sorts it, and her own members,
whom "Your members" on Hosting already names. Nobody else sees either, nothing new is stored, and no email is
sent. So this plan adds no point to `docs/for-the-lawyer.md`. (It also keeps this pull request off a file the
other session is changing.)
