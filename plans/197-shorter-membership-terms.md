# Plan 197: the points a person agrees to when joining a membership, shorter

The founder, 30 December 2026, with a picture of the card on the invitation's page: "this text is soooo long. cut
whatever is not necessary and shorten whatever you can but still keep the meaning crystal clear and legally sound".

## What changed

The six points were 271 words. They are 160 now. They are the area "membership-terms"
(`src/lib/membership/terms-words.ts`), shown on the website's page for joining and resuming and sent whole to the
phone apps, so both changed at once. The version recorded with a joining went from "2026-12-24" to "2026-12-30".

The points now:

1. You pay $160.00 a month, starting today. It renews by itself every month until you cancel. (unchanged)
2. Each month the amount is first held on your card. It is taken when you make your first booking of that month,
   or after 72 hours at the latest.
3. Time you have not used when a month ends expires and is not paid back.
4. You can cancel at any time on "My account". The month that has begun is still paid for, and you keep its time
   until it ends.
5. You can cancel your first membership with Maya Brooks within 14 days of joining, with "Cancel within 14 days"
   on your membership's page or by writing to us. Your membership then ends. You pay only for time you used, at
   the member price (a call you cancelled late or missed counts as used); the rest is given back. By joining you
   ask for your membership to start today.
6. The Payment Terms have the full rules.

## What was cut, and why it could go

- **"If Maya lowers the member price, you pay less from your next month; your time stays the same."** A promise in
  the member's favour, which nobody has to agree to. It stays in the Payment Terms, section 10.8.
- **"Each month gives you 2 hours of calls with Maya."** The line right above the points, on the same card, says
  "$160.00 a month for 2 hours of talk time with Maya Brooks".
- **"(sooner if your card's hold ends sooner; \"My account\" shows the exact time)".** "At the latest" says the
  same in three words. The detail is in the Payment Terms, section 10.3.
- **"Cancel now".** An extra way out in the member's favour (no charge for a month that is only held and has no
  booking). "My account" offers it while it applies, and the Payment Terms, section 10.4, describe it. The point on
  the page states the stricter rule, "the month that has begun is still paid for", which is the warning that was in
  brackets before.
- **"(a request in writing counts from the day it reaches us, and your membership ends when we have dealt with
  it)".** The Payment Terms never said this; the page now says what they say.
- **"if it was charged under your booking's terms".** The Payment Terms, section 10.2, say it without this
  condition: "A call you cancelled late or did not come to counts as time you used."

## What stays, on purpose

- "It renews by itself every month until you cancel": the sentence the rules about payments that renew ask for.
- When the card is charged, that unused time expires, how to cancel and what cancelling costs.
- The 14 days, both ways to use them, what is paid in that case, and "By joining you ask for your membership to
  start today": without that request the time used inside the 14 days could not be charged.
- A last line that names the Payment Terms, so the short points are read together with the full rules.

## Not built, and why

- **No link inside the last point.** The points are plain sentences that the phone apps are sent whole. Every page
  of the website has "Payment terms" in its foot. A link in the point itself is small work if the lawyer asks for it.
- **The Payment Terms were not changed.** Section 10.2 says the join page shows "these rules"; it now shows the
  main ones and names the Payment Terms for the rest. Whether 10.2 should say so is a point for the lawyer
  (docs/for-the-lawyer.md, section 149).
- **The tick box's line and the two lines above the points were not touched.** They were not in the founder's picture.
- **Not looked at on a phone by eye.** The apps draw the server's sentences as they come; `app-membership-check`
  holds what the apps are sent against the same sentences and passes.

## Checks

Type check, lint, all unit tests; `membership-journey-check`, `app-membership-check` and `member-calls-check`
against a private test site; a real picture of the invitation's page.
