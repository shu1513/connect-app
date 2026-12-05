# Plan 85: a call now has no length, and is paid for afterwards

**Status:** written 5 December 2026, from the founder's decisions of that day. Not built. It
builds on plan 84 (`plans/84-available-now-slide.md`, pull request 271), which made "Available
now" a slide.

## For the founder: what this is

Today Ben, a customer, sees that Anna is "Available now" and picks a length from Anna's own
list (15 minutes, 30 minutes, …). When Anna accepts, the full price of that length is reserved
on Ben's card before the call starts. Afterwards he is charged for the minutes both were there.

After this plan Ben picks nothing. He presses "Call now", Anna accepts, and they talk until one
of them hangs up. Ben pays by the minute, after the call. Nothing is reserved on his card
beforehand.

That is simpler for Ben. The price of it is a risk for Anna: if Ben's card refuses the charge
afterwards, Anna is not paid for that call. The founder decided that the host carries this
risk, that hosts are told so plainly beforehand, and chose three guards that keep the risk
small (decisions 5 to 9).

## The founder's words (5 December 2026)

- "I thought that the customer just request a call with the online now hosts without having to
  make a set time such as 15 minutes or 30 minutes, and the customer just get charged by the
  minute."
- "this shortest or longest call length don't apply to the 'online now' it only applies to the
  booked ones"
- On a $0 check of the card when Ben asks, with nothing reserved: "yes on this."
- "at the end of the call, we calculate the total charge and charge that to the customer, if
  the customer's card can't be charged, then we inform the customer and pause his account so he
  can't do this to other hosts."
- Asked whether he wanted the three guards (paused until he pays; a charge along the way on
  long calls; no prepaid cards): "all three guards".
- "Who loses the money when the card fails? the host, and we should be clear with host about
  that upfront. including if that happens, we pause the customer's account"
- On the slide going off before a booked call: "so we will end the 'online now' status
  automatically for a host 10 minutes before her booked call then?" and "she can't slide it on
  10 minutes before a booked call yes? that seems reasonable yes?"
- "how about the automatic end call 2 minutes before her booked call and the count down of that
  2 minutes?" and, on the line that is on screen for the whole call with a countdown for the
  last 2 minutes: "I like [this] idea."

## Decisions

Each one says whose it is. "The builder's" means: chosen by the builder to make the founder's
rule work, and open to change.

### What Ben sees and pays

1. **No length to choose (the founder's).** On Anna's page Ben sees "Available now", her price,
   and one button. Her shortest call, her longest call and her break are for booked calls only.

2. **The price is shown by the minute (the builder's).** Anna's price stays the one she set,
   "per 15 minutes". For a call now Ben also sees it by the minute: "$20.00 per 15 minutes
   ($1.33 a minute). You pay for the minutes you talk."

3. **When Ben asks: his card is checked, nothing is reserved (the founder's).** This is the step
   the app already has: Ben's card is saved with Stripe, which checks with his bank that the
   card is real. Nothing is reserved or charged. If Anna declines or does not answer, his card
   was never touched.

4. **When Anna accepts: nothing is reserved either (the founder's).** The call starts a minute
   later, as today.

5. **Ben is charged after the call, for the minutes both were in it (the founder's).** The
   minutes are counted the way the app counts them today, from the video service's record.
   The money is then taken the way it is for every call today: about a day later, or when a
   refund request has been answered. A report, a refund request and the automatic refund for a
   bad connection all work as they do today.

   *How (the builder's):* about two minutes after the call has ended, when the record of who was
   there is complete, the app asks Ben's bank for the amount. That is the app's first sign that
   the money is there.

6. **On a long call, the app asks the bank every 30 minutes (the founder's guard).** After 30
   minutes of talk the app asks Ben's bank for the 30 minutes just used. If the bank says yes,
   the call simply goes on, and the same happens at 60 minutes, 90 minutes and so on. Nobody
   presses anything, and neither notices.

   *How (the builder's):* a call now is, inside the app, a 30-minute call that makes itself 30
   minutes longer each time the bank has said yes. This uses what the app already has for
   "more time" on a call: the same call runs longer, and each stretch has a payment of its own.

7. **If the bank says no during the call (the founder's).** Both see a countdown of 2 minutes
   with the sentence "This call ends in 2 minutes: the payment did not go through." Then the
   call ends. What follows is decision 8.

8. **If the card cannot be charged: Ben is told, and his account is paused (the founder's).**
   - Ben gets an email and a notice that say what he owes and for which call, and that his
     account is paused until it is paid.
   - While paused he cannot ask any host for a call, booked or now. *(The builder's:)* he can
     still sign in, see the call and pay what he owes, with the same card again or another one.
   - When he pays, Anna gets her money for that call and his account opens again by itself
     (the founder's guard).
   - Anna is told at once that the payment for this call did not go through, that the customer
     has been paused, and that she is paid if he pays.

9. **No prepaid cards for a call now (the founder's guard).** A throwaway prepaid card is the
   easy way to cheat a "pay afterwards" call. Stripe says of every card whether it is prepaid.
   A prepaid card is refused at the moment Ben asks, with a sentence that says so and offers a
   booked call instead (a booked call reserves the money beforehand, so any card will do).
   *(The builder's:)* a card whose kind Stripe does not know is allowed.

10. **A card that owes money cannot be used on another account (the builder's, proposed to the
    founder on 5 December 2026, not yet answered).** Stripe gives every card number a mark that
    is the same on every account. A card that still owes for a call now is refused for a call
    now on any account. Without this, pausing Ben's account is undone by a new email address.

11. **The host carries the loss, and is told so beforehand (the founder's).** Connect does not
    pay Anna for a call whose payment failed. She is told in three places: in a sentence that
    is always on her "Available now" screen, in the Host Agreement, and in the email of
    decision 8. The sentence on her screen *(the builder's wording)*: "A call now is paid for
    after the call. If the customer's card does not work, you are not paid for that call, and
    the customer's account is paused until they pay. On a long call the card is checked every
    30 minutes, so the most you can lose is about 30 minutes."

### When a booked call is near

12. **"Available now" ends by itself 10 minutes before a booked call of hers, and cannot be
    slid on in those 10 minutes (the founder's).** Anna has a booked call at 2:00. At 1:50 her
    slide goes off and she is told why. If she tries to slide it on at 1:53 she is told: "You
    have a booked call at 2:00. You can be available now after it." It stays off after the
    booked call until she slides it on again (plan 84, decision 9).
    *(The builder's:)* "a booked call of hers" is anything she is taken for: a call as host, a
    call she booked herself as a customer, and a time she keeps for someone.

13. **A call now ends by itself 2 minutes before her next booked call (the founder's).** Ben
    asks at 1:40, Anna accepts, the call starts at 1:42. It ends at 1:58.
    *(The builder's:)* the same holds for Ben's own next booked call, if he has one.

14. **No surprise at the end (the founder's).** From the first second both see, on the call
    screen, "This call ends at 1:58 because Anna has another call at 2:00." For the last 2
    minutes the big countdown runs. (Today's countdown is 60 seconds; for a call now it becomes
    2 minutes.)

15. **The longest call now is 6 hours (the builder's).** That is the longest call the app
    allows anywhere. After 6 hours the call ends with the same countdown.

### What goes

16. **"More time" is not asked for in a call now (the builder's).** The call goes on by itself,
    so there is nothing to ask. For booked calls "more time" stays as it is.

17. **Plan 84's rule "every length of hers is offered that fits" goes (the builder's),**
    because there are no lengths. In its place: a call now can be asked for as long as her
    slide is on, which decision 12 ends 10 minutes before a booked call.

## What stays as it is

- Two minutes to answer; the call starts a minute after she accepts; accepting slides her off.
- Silence slides her off; "Decline" does not. The 15-minute wait after a decline and after an
  unanswered request. 3 requests to one host in 24 hours, 10 a day.
- A host's price, and Connect's fee on it.
- Booked calls, in every respect: lengths, the reserve two days before, "more time".
- A call that is too short to be charged (under Stripe's smallest charge, 50 cents) costs
  nothing, as today.
- A customer with an open bank dispute cannot ask for a paid call, as today.
- Members. How a member's included time pays for a call now today is read before building and
  kept exactly as it is; this plan decides nothing new for members.
- Hosts in the six countries whose customers are charged in the host's own name (plan 78): the
  same rules, through the same account as their other payments.

## What can go wrong, said plainly

- **Anna can lose up to about 30 minutes of pay** (the stretch since the last "yes" from the
  bank, plus the 2 minutes of countdown) when a card fails. For a short call that is the whole
  call.
- **A bank can say no to a good customer.** Some banks refuse a charge made when the customer
  is not on a payment page, or want the customer to approve it first. The app treats that as
  "the card did not work": the call ends after the countdown and Ben is paused until he pays on
  the call's page, where he can approve it. This will sometimes hit an honest customer.
- **More card fees for Connect on long calls.** Each 30 minutes is a charge of its own, and
  Stripe takes about 30 cents for each charge on top of its percentage (Stripe's standard price
  in the United States; the account's own rate is to be confirmed). A 2-hour call costs about
  90 cents more in fees than one charge would.
- **A determined cheat can still come back** with a new email address and a new card that is
  not prepaid. Each try costs one host at most about 30 minutes and costs the cheat an account
  and a card.

## What gets built

**Part 1, the rules and the money (server).**
- Asking for a call now without a length; prepaid cards refused; a card that owes refused
  (`askNow`, `finishCardStep` in `src/lib/booking/bookings.ts`).
- Accepting without a reserve; the call is made 30 minutes long, or shorter when a booked call
  of either person is nearer, ending 2 minutes before it (`accept`).
- The helper's new job: at each 30 minutes, ask the bank for the stretch just used and make
  the call 30 minutes longer (or as far as fits); on "no", end the call 2 minutes later. After
  the call, ask the bank for the last stretch. Built on the payments a call's added time has
  today (`src/lib/extend/`, `src/lib/payments/hold.ts`).
- The pause for a call that could not be charged, the page to pay what is owed, and the pause
  lifting itself when it is paid.
- "Available now" off 10 minutes before a booked call, and not on in those 10 minutes
  (`stillHere`, `setAvailableNow`, `instantOffer`).
- `scripts/now-check.ts` and a new `scripts/pay-after-check.ts`, in Stripe's test mode, with
  Stripe's test cards for "refused", "wants approval" and "prepaid".

**Part 2, the website.** Ben's "Call now" page without lengths and with the price by the
minute; the call screen's line and the 2-minute countdown; Anna's sentence of decision 11;
the pages and emails of decision 8.

**Part 3, the phone apps.** The same, on both phones (the founder's standing rule: everything
is in the apps too).

**Part 4, the words.** The card agreement beside Ben's tick box (today it says a fixed amount
is reserved), the Payment Terms and the Host Agreement, and the lawyer's file.

Each part is a pull request of its own, with Astra's check and CodeRabbit's, as always. Parts 1
to 3 go live together behind one switch, so that no customer meets half of it.

## How it is tried

- Unit tests for every rule (when the bank is asked, how far a call may run, when the slide
  goes off, who is refused).
- `scripts/pay-after-check.ts` on a private test database with Stripe's test mode: a short
  call paid after; a long call with two "yes" and then a "no"; a prepaid card; a card that
  owes, tried from a second account; paying what is owed lifts the pause and pays the host;
  a booked call 20 minutes away.
- The website in a browser and the apps on the test phones.
- Not possible on this computer: a real call's record of who was there (the video service's
  messages do not reach it), so the minutes are written by hand in the checks, as in the
  checks of today's calls.

## What is not in this plan, and why

- **One ID, one account.** The founder asked whether a passed ID check stops a second account.
  Not today: customers are only asked for an ID for a free call or by a host who wants verified
  customers, and the app keeps no ID number, birth date or picture, so it cannot tell that two
  accounts showed the same ID. The founder's answer (5 December 2026): "that is not good. we
  should have a way to make sure one ID is only linked to one account." That is decided and
  gets a plan of its own (plan 86), because it changes the ID check for everyone, hosts too,
  and what the app keeps about a person. In short: Stripe's result holds the ID's number, kind
  and country; the app would read the number once, keep only a scrambled mark made from it,
  and refuse a check whose mark another account already has. Open there, and asked of the
  founder: whether a customer must pass the ID check before a first call now. Until plan 86 is
  built, decision 10 here (the card's mark) is what keeps a paused customer from coming back.
- **Reserving money before or during the call.** The builder proposed it twice (a reserve for
  the first 15 minutes when the host accepts; reserving ahead in steps). The founder chose
  charging afterwards with the three guards.
