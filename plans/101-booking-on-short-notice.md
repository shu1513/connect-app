# Plan 101: a call can be booked on short notice

This is a plan only. Nothing in it is built yet.

## Why

On 8 December 2026 the founder pressed "Accept" on a test request and read "The time to answer
this request has passed." Looking into it showed how early everything has to happen today for a
paid call:

- the customer's money must be held 24 hours before the call (the founder's rule of 19 November,
  for a card that fails);
- the host must answer 6 hours before that, so 30 hours before the call;
- the customer must ask 8 hours before that, so 32 hours before the call;
- and every host has a "Shortest notice" of 1, 2 or 3 days, which holds for free calls too.

The founder: "that is ridiculous", and then: "what if someone sees the host is available in the
next hour or 30 minutes and books the host, and the host accepts shortly after". Today that
cannot happen, for a paid call or a free one. The only quick way is "Available now", where the
call starts at once.

The 6 and the 8 hours were Fable's own numbers (module record, "Builder's own decisions after
Astra's second check"). The founder never confirmed them.

## What the founder decided (8 December 2026)

1. **A customer can ask for a time until 10 minutes before it starts.** ("I think the customer
   can book up to 10 minutes before the host's available time.")
2. **The host can answer until shortly before that time.** The founder said "until maybe right
   before that request time". Fable proposed 5 minutes before the start, the moment the call's
   room opens, and gave the reason in rule 2 below. The founder read it and answered "write the
   plan".
3. **Hosts who are on a notice of 1 day today move to 10 minutes.** ("move them to 10 minutes")
4. **The page where the customer asks must say when cancelling is no longer free.** Fable had
   written "The booking page would have to say so before he asks"; the founder: "I agree".

## What happens, told with Hana and Sam

Hana is a host. Her price is $20 for 15 minutes, her cancelling rule is "free until 12 hours
before the start", and her shortest notice is 10 minutes. Sam is a customer.

**The good case.** It is 2:15 PM. Sam sees that Hana is open at 3:00 PM and asks for 15 minutes.
His page says, before he sends it: he will have an answer by 2:55 PM; the time to cancel for
free has already passed, so once Hana accepts, cancelling costs the full $20; until she accepts
he can take the request back for free. Hana gets an email and an alert on her phone at once. At
2:30 PM she accepts. Within seconds $20 is held on Sam's card, and he is told the call is
booked. At 2:55 PM the room opens.

**Hana does not answer.** At 2:55 PM Sam's request ends by itself and he is told. Nothing was
held. He is not left guessing until 3:00 PM.

**Sam's card fails.** Hana accepts at 2:30 PM, and the hold on Sam's card does not work. Sam is
told at once, by email and on his phone, and can confirm his card on the call's page until
2:45 PM. If the money is still not held then, the call is cancelled at no cost and both are
told. The room cannot be entered while the money is not held, as today.

**A call booked days ahead is as before.** Sam asks on Monday for Friday at 3:00 PM. Hana
accepts on Tuesday. The money is held on Wednesday at 3:00 PM (2 days before). If it fails, Sam
has until Thursday at 3:00 PM (24 hours before) to fix it, with one reminder, as today.

## The rules

1. **How late a time can be asked for.** Until the host's "Shortest notice" before its start.
   The choices become: 10 minutes, 1 hour, 4 hours, 1 day, 2 days, 3 days. A new calendar starts
   with 10 minutes. Nobody can ask for a time less than 10 minutes ahead, whatever else holds.
   A paid call and a free call follow the same rule: the extra day and a half for a paid call
   is gone.
2. **Until when the host can answer.** Until 24 hours after the request, or until 5 minutes
   before the start, whichever comes first. The same for a paid and a free call. Why not the
   very last second: if Hana said yes at 2:59 PM, Sam, who gave up at 2:58, would owe money for
   a call he no longer expects. At 5 minutes before, the room opens, so a request that is still
   unanswered then is over, and Sam knows.
3. **When the money must be held.** 24 hours before the start, as today. When the host's yes
   comes too late for that, 15 minutes after her yes, and never later than the start. The
   moment is fixed when she says yes and does not move afterwards. Everything else is as today:
   the hold is tried once by the app, 2 days before the call or right away if the call is
   sooner; a customer whose card fails is told and can confirm the card on the call's page;
   money not held in time means the call is cancelled at no cost, and both are told.
4. **Cancelling.** The host's own rule is unchanged. A customer who asks after the time for
   free cancelling has passed is told so before he asks (the founder's decision 4).
5. **A host is told at once about a request she must answer within the hour.** Today a host
   gets at most one email an hour about new requests. A request for a call in 30 minutes would
   often run out before she hears of it. So a request whose answer is due within the hour does
   not wait for that hour to pass. The other rule stays: she is not written to while a call of
   hers is under way or starts within 15 minutes.
6. **A time a host keeps for one person, and a time she proposes,** follow rule 1 with 10
   minutes (her own notice does not count there, as today): it can be kept, and booked, until
   10 minutes before its start. Booking it is her yes, so rule 3 counts from that moment.
7. **A member's booking** already follows only the host's notice. It now goes down to 10
   minutes like everyone's.
8. **Hosts of today.** A host on "1 day" moves to "10 minutes". A host on "2 days" or "3 days"
   keeps it.

"Available now" (a call that starts at once and is paid for afterwards) is not touched.

## Fable's choices (not confirmed one by one)

- **5 minutes before the start for the host's answer**, in place of "right before" (rule 2).
  Said to the founder with the reason before this plan was asked for.
- **The list of notice choices** (10 minutes, 1 hour, 4 hours, 1 day, 2 days, 3 days). The
  founder named only the 10 minutes.
- **15 minutes to fix a failed card after a late yes.** Fable first said "cancelled at once".
  The app tries a card once and needs a moment for it, and a card that only wants its owner to
  confirm it at the bank should not cost him the call. 15 minutes is still short enough that
  Hana knows well before most calls.
- **A host on 2 or 3 days keeps it.** "1 day" is what every calendar starts with, so most hosts
  never chose it. 2 or 3 days is always a choice she made herself.
- **A host is told at once** about a request due within the hour (rule 5), by email and phone
  alert. It does not ring like a request for a call now.
- **The words of the booking page get a new version number** (`CARD_CONSENT_VERSION`
  "2026-12-e"), because the points a customer reads beside the card box change. Nothing about
  the card itself changes.

## What gets built

### Part 1: the rules, the website, and what the server tells the phone apps

- `src/lib/booking/rules.ts`: the notice in minutes (`NOTICE_CHOICES_MINUTES`, shortest 10);
  `latestRequestAt` and `earliestStartFor` without the paid lead; `answerDeadline` as rule 2;
  a new `payByAtYes` as rule 3; the kept-time rules in minutes. The numbers 6 and 8 hours go.
- Database change `0114`: a new column `notice_minutes` on a host's calendar, starting at 10.
  Filled from today's setting: 1 day becomes 10 minutes, 2 and 3 days stay (as 2,880 and 4,320
  minutes).
- `src/lib/booking/bookings.ts`: the host's yes (`acceptInStep`) writes the pay-by moment of
  rule 3. Until the yes a request has none.
- `src/lib/booking/jobs.ts`: rule 5 in `tellHostsAboutNewRequests`. The jobs that hold the
  card, remind and cancel are read again against a pay-by that is minutes away, and changed
  only where they do not hold.
- The page where a customer asks (`book-page.ts`, `book-words.ts`), on the website and, from
  the same words, in the phone apps:
  - "You will have an answer by …" with the new deadline.
  - When the time for free cancelling has already passed: "The time to cancel for free has
    already passed. Once Hana accepts, cancelling costs the full booked price. Until then you
    can take the request back for free." For a member: "… cancelling uses all the time you
    booked." For a kept time: "Once you book …".
  - The card point: "If your card cannot be held, we email you and you can fix it until
    [24 hours before]. If Hana accepts later than that, you have 15 minutes from her yes. After
    that an unpaid call is cancelled at no cost." When 24 hours before has already passed, only
    the 15 minutes are said.
- The host's calendar settings (website page, and what the server sends the app): the new
  choices and a new line under "Shortest notice": "How close to its start a time can still be
  asked for. You can answer a request until 5 minutes before the start." The old line about
  paid calls needing longer goes.
- The sentence a host reads when a time she wants to keep is too soon, in minutes.
- Unit tests for every rule, and the check scripts that use these deadlines brought up to date
  (`booking-check`, `kept-time-check`, `app-booking-check`, `app-calendar-check`,
  `notifications-check` and the others that set a notice).
- `docs/module-record.md`.

### Part 2: the phone apps

- The calendar settings screen sends the notice in minutes (`noticeMinutes`). The choices and
  their words come from the server already.
- The asking screen shows the server's points, so its words change with part 1. Looked at on
  the iPhone simulator and the Android test phone: asking for a time 20 minutes ahead,
  accepting it as the host, and the card that fails.

## How it is checked

- Unit tests of the rules, with the examples above as cases (2:15 PM for 3:00 PM, the yes at
  2:30 PM, the pay-by at 2:45 PM; a yes 4 minutes before the start is refused; Friday's call
  keeps Thursday 3:00 PM).
- A check script against a private check database and Stripe's test mode: a paid request for a
  time 20 minutes ahead is sent, accepted, and held; one with Stripe's failing test card is
  cancelled after 15 minutes and both are told; an unanswered one ends 5 minutes before the
  start.
- A walk in a browser and on both phones.

## What is not built, and why (kept up to date)

- **No email to hosts whose notice moves to 10 minutes.** Fable's reading: Connect has no hosts
  with real customers yet, since payments still run in Stripe's test mode. If that is wrong,
  one email to each moved host is added before this goes live.
- **The old column `notice_hours` stays in the database, unread.** Several sessions share one
  test database, and older code still reads it. It is removed in a later change.
- **A short-notice request does not ring.** The ring (plan 90) is for "Available now". The host
  gets an email and a phone alert. A ring can be added if hosts miss these requests.
- **Nothing is held when the customer asks.** Holding at that moment would make a yes always
  count, but it would put a hold on the card of everyone who is then declined. The founder's
  rule stays: nothing is held before the host's yes.

## For the lawyer (each is in `docs/for-the-lawyer.md`, point 55)

- A customer who asks after the time for free cancelling has passed owes the full price from
  the moment the host accepts. Is the sentence on the asking page enough?
- Connect changes a setting of existing hosts (their shortest notice) by itself.
