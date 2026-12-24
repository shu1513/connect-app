# Plan 170: one email to a host who has gone quiet

Asked for by the founder on 23 December 2026: "Maybe we should send an automatic email to hosts
who haven't been active for 45 days." And, about the one group that gets nothing today: "I think
we should email in this case. so we don't lose a potential host. something like Creator Blvd is a
way to make money, see if you can use it to make money for yourself (something like that but in
much nicer way without feeling so business or transaction like)." And: "we can do the unsubscribe
thing for marketing materials." The first draft of the words was "too much useless words"; the
short one below was then built on the founder's "do it".

## What a quiet host gets today

- Maya has money waiting: a reminder after 30 and after 60 days, and the money is sent after 90
  (plan 79).
- Maya has not opened the app for 14 days and three people's requests ran out: she is paused and
  gets one email (plan 155).
- Maya is quiet, with no money waiting and no such pause: nothing. This plan is for her.

## The rules

1. **Who.** A host in the United States whose page is approved, who has given no sign of life
   for 45 days (the founder's number), who has no money waiting at Connect, whose hosting is not
   paused and whose account is not paused, closed or deleted.
2. **Once for each quiet stretch.** One email. If she comes back and goes quiet again, the count
   starts again and she can get one more.
3. **The words** (the founder saw them; "Advertisement" and the postal address are what United
   States law asks for):

   > Subject: Your page is still here
   >
   > Hi Maya,
   >
   > Your followers would love to talk with you. Open a few hours and let them book a call:
   > https://…/host
   >
   > —
   > Creator Blvd · 1 Main Street, Springfield
   > Advertisement. To stop emails like this: https://…/unsubscribe?…

   No sum of money is promised.
4. **A way to stop.** The link at the bottom stops emails of this kind for good, with one press
   and no sign-in. It does not touch her call reminders or any email about calls or money. Mail
   programs that offer their own "unsubscribe" button get it too. Marking the email as spam stops
   these emails as well.
5. **Switched off until there is a postal address.** United States law asks for the sender's
   postal address in an advertising email. While the setting `QUIET_HOST_EMAILS_ADDRESS` is empty
   nothing is written and nothing is sent. It is a setting of its own: setting it does not switch
   on the follower emails (`FOLLOW_EMAILS_ADDRESS`) or the "a time opened" emails
   (`TIME_OPENS_EMAILS_ADDRESS`).
6. **The last look before sending.** An email that waited is not sent when the address is gone,
   she has stopped these emails, she has come back meanwhile, her account or her hosting has been
   paused or closed, money has come in for her, or her email address has changed.

## What the law's own pages say (read on 23 December 2026)

- **United States** (the Federal Trade Commission's guide to the CAN-SPAM Act): this is a
  "commercial" email. No permission is needed first. It must have an honest sender and subject,
  say that it is an advertisement, show a valid postal address (a street address, a post office
  box registered with the Postal Service, or a registered private mailbox), and give a clear way
  to stop all marketing emails that is kept within 10 business days. Up to $53,088 for each
  email that breaks the rules.
- **United Kingdom** (regulation 22 of the Privacy and Electronic Communications Regulations)
  and **the European Union** (Directive 2002/58, Article 13): an advertising email to a person
  needs their yes first. The one exception needs a way to refuse at the moment the address was
  collected, and our sign-up offers none.
- **Canada:** a yes is needed, but an existing business relationship counts as one. Read only in
  summaries: the official pages turned automatic readers away.
- **Switzerland:** like the European Union. Read only in summaries.
- The six countries of plan 78 (Australia, Singapore, New Zealand, Japan, Hong Kong,
  Gibraltar): not read.

So only hosts in the United States get the email. The questions for the lawyer are in
`docs/for-the-lawyer.md`, section 115.

## The builder's choices (the founder may change any of them)

- A host quiet for 90 days or longer on the day the email is switched on gets none: the email is
  written between day 45 and day 90 only, so that the first day does not write to everyone who
  left long ago.
- "No money waiting" means no share of hers that Connect holds and has not sent yet, however
  small. Money in an own Stripe account of hers (plan 78) does not count.
- These emails wait behind sign-in links and emails about calls, like the other bulk mail.
- The same words go to a host who already has hours open.
- The round runs once a day, with the reminders of plan 79.
- No switch on the Account page: the link in the email is the way to stop.
- The Privacy Policy (draft of 24 December 2026) names this email in section 3.

## How it is built

- `user.marketing_emails` (new column, on to begin with): her own "stop" for advertising emails.
- `src/lib/profiles/quiet-host-rules.ts`: the numbers, the key, the setting and the words.
- `src/lib/profiles/quiet-host-email.ts`: the daily round and the last look before sending.
- `src/lib/notifications/unsubscribe.ts`, `src/app/unsubscribe/page.tsx`,
  `src/app/api/unsubscribe/route.ts`: the link's fourth kind, `what=marketing`.
- `src/lib/notifications/delivery.ts`: the last look. `provider-events.ts`: a spam complaint
  switches these emails off too.
- `worker/closer.ts`: the daily round.
- `scripts/quiet-host-email-check.ts`: the real check, against a local database.
- The phone apps need nothing: this is an email only.

## What is not built, and why (kept up to date)

- **The email is not switched on.** It needs a postal address from the founder (a street
  address, a registered post office box or a registered private mailbox), put into
  `QUIET_HOST_EMAILS_ADDRESS` at Render. Until then nothing is written.
- **Hosts outside the United States get no email.** Their countries ask for a yes first. It
  would need a tick at sign-up ("Email me tips about hosting"), which the founder has not asked
  for.
- **No way to switch these emails back on** after stopping them. Nobody asked for it; it would
  be a line on the Account page and in the phone apps.
- **One link does not stop the follower emails or the "a time opened" emails too.** Each has its
  own link. Whether one link must stop all three is a question for the lawyer.
