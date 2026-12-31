# Plan 195: an invitation asks first, can carry a message, and is answered with "Accept" or "Decline"

Decided by the founder on 30 December 2026, over three rounds of real pictures of the page after a call and of the
box an invited person gets. There was no planning round: he chose from pictures, and this file records what he
chose. Astra was asked once, about the code.

## The problem, in his words

Pressing "Invite Sam Lee to my membership" sent the invitation at once.

> "I feel that after pressing 'Invite Sam Lee to my membership' button, there should be a confirmation screen where
> the host can see how much this membership is and how much time Sam Lee gets (something like 'Invite Sam Lee to be
> my member? My members pay $60 a month and have 2 hours of talk time with me.'?), and optionally send Sam Lee a
> message."

And about what Sam receives: "I don't like the word 'inner circle'"; "remove 'Nothing is charged unless you
join.'"; "before the description, Sam should probably see Maya's message to him".

## What stands now

**The host: the button asks first, in place.**

- "Invite Sam Lee to my membership" opens, where the button stood, **"Invite Sam Lee to be my member?"** with
  **"My members pay $60.00 a month and have 2 hours of talk time with me."** (his words), a box "Add a message to
  Sam Lee (optional)", and the buttons **"Invite"** and **"Not now"**. No box over the page (plan 172).
- The same on the page about one person, and in the phone apps on the screen after a call and in the list of
  people.
- The message is at most 300 characters and passes the word filter of messages (plan 60). One that is too long or
  holds a word that is not allowed refuses the invitation whole: "The invitation was not sent. ...". It is kept
  with the invitation (`membership_invitations.message`, migration 0176). It is not a message of a conversation:
  it starts none and counts toward none of a conversation's limits.

**Sam: the box, with the message first.**

- Title: **"Maya Brooks personally invited you to become a member"**. He wrote "... to become her member"; the app
  does not know whether a host is a woman or a man, so "a member" (the builder's, shown to him). "Personally" was
  in his first sentence of the description; it stands in the title so that it is said once (he chose this,
  "Picture B").
- Then what Maya wrote, in quotation marks, signed **"- Maya Brooks"** (his: "'... as a member.' - Maya"). The
  name follows on the same line and is not bold (his, from the first real picture: it "doesn't have to take up
  another line if it doesn't need to. also it doesn't have to be bold right?"); it goes to the next line whole
  only when the line is full. The app keeps only a host's whole name. Left out when she wrote nothing.
- Then: **"The membership is $60.00 a month for 2 hours of talk time with Maya Brooks, and your bookings do not
  need approval. This invitation is open until Dec 31, 11:05 PM EST."** (his sentence; "approval" for his
  "approvals").
- The buttons are **"Accept"** and **"Decline"** (his words; they were "See the invitation" and "Not now").
  "Accept" opens the invitation's own page, with the terms, the tick and "Join": a payment that repeats every month
  cannot start from the box alone. "Decline" ends the invitation at once and frees its place. The Escape key and a
  press beside the box only close it.
- "Nothing is charged unless you join." is gone from the box, from the invitation on the host's page, from the
  paragraph of the invitation's own page and from the email. Under "Join" the line "The next page asks for your
  card. Nothing is held before that." stays.

**Where Sam finds the invitation again** (he asked), until it is answered or runs out:

- **A row on Home** (his: "should the invitation also be a row on customer's home page?", and it "should come after
  the customer's immediate calls"): right under the card of a call that is about to start, above "available now",
  a time set aside, "has new openings", the calls to come, the requests and the calendar. Maya's picture, the
  title, and one button, **"See the invitation"**, which opens Maya's page. It first had "Accept" and "Decline";
  he, from the picture: "rather than just 'Accept' and 'Decline', I think it should instead lead the customer to
  the invitation, because the customer needs to see more details before deciding." The newest open invitation
  only.
- **On Maya's own page**: the same as the box, with what she wrote, the description, "Accept" and "Decline".
- **In the email**: its subject is the new title, what she wrote stands first, and the link opens the invitation's
  page.

**"Decline"** (the builder's choices, told to him):

- The invitation's line is kept with the outcome "declined"; the membership row ends as an invitation that was
  never accepted.
- Nobody is written to. Sam did it himself, and Maya gets no email about a "no" (plan 140: ask before adding an
  email). Her list of people simply shows "Invite Sam Lee to my membership" again.
- Only the invitation the button was shown for: a newer one from the same host is never ended by an older box.

**The invitation's own page lost its list "Maya Brooks's next open times"** (his, from the picture: "I don't think
that we need" it). Her open times stand on her page, one step back. In the apps too.

## How much cheaper (the founder, 30 December 2026, after the pictures)

"If the membership price is cheaper, shouldn't the invitation the customer receives say that it is how much cheaper
than the normal price?" His sentence, word for word:

> The membership is $60.00 a month for 2 hours of talk time (70% off the regular price), and your bookings do not
> need approval. This invitation is open until {date}.

- The percentage is the member price per 15 minutes against the host's regular price per 15 minutes
  (`percentOffOf` in `src/lib/membership/rules.ts`): whole percent, rounded down so it never says more than is true.
- Where a member's time is not cheaper (or the two prices are in different money), the brackets are left out and the
  sentence reads on without them.
- The sentence no longer says "with Maya Brooks": the title right above it names her.
- It stands in Sam's box, on the host's page and in the phone app (the server sends the sentence). The invitation's
  email gets one short line after its description: "That is 70% off the regular price."
- The invitation's own page ("Accept" opens it) is unchanged: it already shows both prices.

## Not built, and why

- **The rest of the invitation's own page is still long** (he: "too much text here don't you think?"). Its top
  paragraph and the sentence with both prices are already decided, in plan 194, part 4, and are built there. The
  six points under them are what the person agrees to with the tick; shortening them is shown to him in a picture
  first, and asked of the lawyer.

- **The tick beside "Join" stays.** It is the agreement to a payment that repeats: a question for the founder and
  the lawyer, not for this plan.
- **"Invited. They have 24 hours to join, ..."**, the long notice the host reads after inviting, stays. The builder
  suggested dropping it; the founder has not answered.
- **A green invite button.** He asked; the builder advised orange (green means "next step" and "enter the call
  now"); he has not come back to it.
- **No question when her hours have no room** (plan 163): there the button opens the calendar of her hours, whose
  "Save and invite Sam" is its own second step. No message can be sent from there.
- **What she typed is lost on the website when the invitation is refused** (a word that is not allowed): the page
  comes back with the sentence, and the box is empty. In the phone apps it stays in the box.
- **One open invitation on Home.** Someone invited by two hosts sees the newer one first, and the other once the
  first is answered. Both stand on their hosts' pages and in the emails.
- **No translation.** The new sentences are English in every language until the founder says "translate".

## Astra's check of the code (30 December 2026)

No hole about money or about who may read or end an invitation. Eight points; three taken.

- **Taken.** An invitation whose 24 hours are over cannot be declined: it runs out, as before, and both are told.
  The website's box closes when the server says nothing is open any more (taken back or run out while it was up).
  The invitation's email, if it was still waiting to be sent, is not sent once the invitation is over.
- **Not taken, before launch.** An app or an open browser tab from before this change does not understand the box's
  new buttons, and shows no box (the invitation is still on Home's row, on her page and in the email). There are no
  real users yet.
- **Not taken, on purpose.** Without the page's script the button invites at once with no message, as it always
  did. A "Decline" that did not reach the server closes the box all the same, and the row on Home is still there
  to press again. The browser counts some signs (emoji) double toward the 300, so it stops a little early.

## A safety review of the commit (31 December 2026)

An automated review of the pushed commit raised three points about the host's own words. All three hold; two are
closed, one is closed in part.

1. **A deleted account kept the words.** On the lines of an invitation that stay (a membership that was joined), the
   message is now emptied when either of the two people is wiped (`src/lib/profiles/wiping.ts`). Not played by a
   check script: no script wipes an account with a joined membership and a message.
2. **The founder's switch "No messages between hosts and customers" did not cover them.** With the switch on, an
   invitation with a message is refused ("The invitation was not sent. Messages are switched off for the moment.
   Please invite again without a message."); without a message it goes as before. The message field itself is still
   drawn while the switch is on: it is an emergency switch, and hiding the field would touch four screens.
3. **Her words stand in an email that we send.** They are now put on one line inside their quotation marks, so her
   line breaks cannot make a paragraph that looks like ours. **Before launch:** a web address she types is still
   there, and a mail program may make it a link. Messages in the app have no rule about links either. Asked
   whether her words should stay in the email, the founder said "Keep them" (31 December 2026): they stay, and web
   addresses are not refused. To look at again before launch.

## My own review, in place of CodeRabbit (31 December 2026)

CodeRabbit had used up its reviews, and the founder asked the sessions to settle who gets it: the pricing work
(plan 194) changes how prices are worked out, so it went there. Pull request 796 was merged on green checks, after
Astra's check and the safety review above. Then I read the whole merged change line by line, as a reviewer would.
Nothing about money or about who may do what. Six small things, all fixed in a follow-up:

1. "the invitation was declined" is saved as the reason a membership row ended, but was missing from the list of
   reasons a person can be shown (`reason-words.ts`), which is meant to hold every saved reason.
2. On the phone, the question stayed "open" in the screen's memory after an invitation went out: had the button come
   back later (declined, run out), the question would have stood open by itself. It is closed once the invitation is sent.
3. Two comments had been cut off from the code they describe by my new lines (`delivery.ts`, the app's `home.ts`).
4. One comment still spoke of "Decline" on the Home row, which is gone; one said "DRAFT".

Looked at and left: the phone's Home row after "Decline" in the box leaves by itself (Home reads itself again while
it is in front); an old invitation link after "Decline" says the invitation is no longer open, as for one taken back.

## Where it is

- Asking and sending: `src/components/invite-ask.tsx`, `src/lib/membership/invite-message.ts`,
  `invite` and `declineInvitation` in `src/lib/membership/join.ts`, `inviteAskFacts` in
  `src/lib/membership/after-call.ts`.
- Sam's side: `src/components/invitation-pop.tsx`, `src/components/invitation-message.tsx`,
  `src/app/api/membership/invitation/route.ts`, `src/app/h/[handle]/page.tsx`, `src/app/page.tsx`,
  `src/app/h/[handle]/membership/actions.ts`.
- The apps: `src/lib/app-door/membership.ts`, `people.ts`, `results.ts`, `home.ts`;
  `mobile/src/memberships/invite-ask.tsx`, `invitation-box.tsx`, `mobile/src/home/invitation-row.tsx`.
- Words: `host-sentences.ts` (`inviteAsk`, `inviteAskWhat`, `inviteMessageHint`, `inviteYes`),
  `member-sentences.ts` (`inviteTitle`, `popWhat`, `acceptInvitation`, `declineInvitation`), `refusal-words.ts`,
  `email-sentences.ts`.
