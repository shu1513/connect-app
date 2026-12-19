# Plan 120: "Reserve", a shorter host page and a shorter booking step

## For the founder: what this is

The founder looked at pictures of a made-up host, Maya, on 13 and 14 December 2026, and said
what a visitor should not have to read. The rule behind every point: **nobody should have to
read text they do not need.**

Sam opens Maya's page. He now sees, from the top:

1. Her photo, her YouTube name, her rating and her languages.
2. Her own words ("I make cooking videos for busy weeknights…").
3. Her accounts: "YouTube: @mayacooks", "Instagram: @mayacooks".
4. The "Follow" button.
5. A box headed **"Maya's availability"**: the lengths with their prices ("30 minutes,
   $50.00"), one line "Time zone: America/New York", the month, and the times of the chosen day.

Sam presses 3:45 PM. The time turns blue, and an orange **"Reserve"** button appears under the
times. He presses it and reads the next page, headed **"Call with Maya"**:

- When and the price ("$50.00 for 30 minutes").
- A box "Request a call with Maya" with **one line** in view: "Nothing is charged
  now. If Maya accepts the call, $50.00 is held on your card 48 hours before the call starts.
  You will be charged after the call." Everything else is under "Full details".
- The tick box, with two sentences. The rest is under "Card terms" right below it.
- "Continue to card details". The button after the card says **"Request to book"**.

## What the founder decided (13 and 14 December 2026)

1. The price box at the top of a host's page goes ("$25.00 per 15 minutes", "A private
   one-to-one video call. Free to cancel…", the button "See open times").
2. "Reserve" is the button, and it belongs to the calendar: it appears after a time is chosen.
3. "Follow" stands after her accounts.
4. "(account confirmed)" goes.
5. The calendar box is headed "Maya's availability". The sentences "This sends a request. It
   does not reserve the time…" and "You can ask Maya for a time until 10 minutes before it
   starts" go. The time zone line only names the time zone.
6. A day with open times is green; what the person has chosen is blue.
7. The booking step is headed "Call with Maya".
8. The box of points is shorter, and so is the tick box ("way too long and probably not
   necessary for the user to read the whole thing").
9. "Yes, build it", after pictures of all of the above.
 10. After the build had begun, about the booking step: the words "When" and "Price" go ("people
    have eyes"), and so does the line with the same moment in the host's time zone ("For Maya:
    Tuesday, December 15 at 3:45 PM EST"). The note's label is "Message to Maya".
11. Also said then, and **not built yet**: the sentence about the card should stand on the page
    where the card is entered, as short as "keep card for future calls", with the rest tucked
    away. See "Not built, and why".
12. Then, about the box: its title is "Request Maya a call at this time" ("request" already
    says that she has to accept), and its line is "Nothing is charged now. If Maya accepts the
    call, $50 would be held 48 hours before the call starts. You will be charged after the
    call", so that holding and charging are kept apart. The cancelling rule left the line and
    is under "Full details". Mine: the title reads "Request a call with Maya at this time"
    (the same words in the usual English order), "$50.00 is held on your card", and for a call
    less than 72 hours away the line ends "48 hours before the call starts, or right away if
    the call is sooner", because then her yes can come inside the 48 hours.
13. Under "Full details", the sentence "Other people may ask for the same time, and Maya
    chooses." goes. (The email that confirms a request and the request's own page still say
    it; the founder spoke of the booking step.)
14. A cancelling rule that is not free right up to the call is shown, not tucked away ("if Maya
    has a cancelling rule that is not free right before the call, I think we should show it").
    So a host's rule of 1, 12 or 24 hours stands in view as a second line under "Nothing is
    charged now…", and so do the words for a call that starts sooner than her time for free
    cancelling. For a paid call, "You can cancel for free any time before the call starts."
    stays under "Full details"; a free call has that sentence in view, as before. (Third pull
    request, website and server; the apps take it from the server.)
15. "Nothing is charged now." in place of "Nothing is held or charged now." where it fits ("most
    people don't know what is hold"): on the card page, on the card page of a kept time, and in
    the points of a call now. Left as they are: the sentences that look back ("Nothing was held
    or charged", in the emails and notes after a request ended), which the founder did not name.
16. The app's grey line "A live, private one-to-one video call. It is not recorded. You can
    cancel for free any time before the call starts." goes from the booking screen ("remove the
    line", after a picture of it). The server still sends it (`what`), for an app built before;
    for those it names the cancelling rule only when cancelling is free until the call starts,
    so that a rule that costs something, which is in view (decision 14), is not said twice. (An
    app built before still shows "free any time" in that line and among its points.)
17. The box is headed "Request a call with Maya", without "at this time".
18. "…or immediately if the call is sooner", in place of "or right away". The same word in the
    sentence under a request that waits and in the email that confirms a request (Astra found
    the first; mine).
19. The page of a request, as the customer sees it (the card page was the one looked at): its
    heading is "Call request to Maya" in place of "Your request to Maya"; the words "When" and
    "Price" go (a screen reader still hears them on the website); and the line with her account
    ("YouTube @mayacooks") above "Your card" goes ("here we don't need the handle"). Website and
    apps. Mine: the heading and the missing labels hold at every stage of the request, not only
    at the card step, since it is one page; a host's view of a request keeps its labels; the
    emails still say "Your request to Maya was sent".
    To know: her account stood at the card step since plans/62 (decision 28), so that a
    customer sees whose confirmed account the request goes to at the moment the card sends it.
    The booking step right before it still shows it, and so does her page.
20. Asked, and **not built**: a card kept on file for the next bookings, ticked by default, with
    a way to switch or remove cards. Connect has no such thing today (a card is kept for one
    booking and removed after the call). It is a feature of its own and needs a plan first.
    To know: the line was put there in plan 45, part 06, to say on the screen where a card is
    asked for that this is a live call between two people, which is the kind of sale the app
    stores allow outside their own payment. No store rule asks for that sentence on that
    screen. The app's first screen still says "Private one-to-one video calls with the people
    you follow", and the store listing can say the rest.

## What I decided, and the founder has not confirmed

- **"availability", not "availabilities".** The founder wrote "Maya's availabilities"; I wrote
  the usual English form and said so.
- **Which green and which blue.** Green is the one a host's own hours grid already uses
  (`#dcfce7` with `#166534`). Blue is a plain mid blue (`#2563eb`). The chosen day is blue too,
  so that one rule holds: green is open, blue is chosen. "Reserve" and the arrow to the next
  month stay orange.
- **The lengths say "free" for a free host** ("30 minutes, free"). With the price box gone,
  nothing else on her page says so.
- **"Maya only takes calls from people who have confirmed their ID"** moved from the price box
  into the calendar box. It is something a visitor must know before choosing a time.
- **Under a member's calendar and under "Available now" the heading keeps its old words** ("Or
  ask the ordinary way, at the regular price", "Or ask for a call later"). They say what this
  second calendar is.
- **A member's calendar has "Reserve" too.** It is the same calendar.
- **One line in view on the booking step** (that it is one line; its words for a paid call are
  the founder's, decision 12). For a free call: the cancelling rule. A time the host kept for the
  person keeps one more line in view, "Your call is booked as soon as your card is saved.":
  there nobody has to accept, so the press is final.
- **"This is a request, not a reservation" became "Maya has to accept before the call is
  booked."**, under "Full details". It cannot stand right after a button that says "Reserve".
- **The words of the shorter tick box**, and which three sentences moved under "Card terms"
  (held while the customer is not present; more time on the same card; the card removed after
  the call). The wording has a new version, "2026-12-g".
- **"Request to book"** on the button that sends a free request and on the button of the card
  step. A time kept for the person keeps "Book this call" and "Save card and book the call".
- **"(confirmed)" left the host cards in search** as well, so the pages agree.
- **A new Terms draft of 15 December**: section 4.5 no longer depends on the words "account
  confirmed" standing on the page, and section 5.5 says that a button called "Reserve" or
  "Request to book" sends a request.

## One more press

Before, a press on a time opened the next page at once. Now Sam presses the time and then
"Reserve". The founder was told and chose it.

## What an app built before this change shows

The server stopped sending the two sentences of the calendar box, so an older app no longer
shows them. It still shows its own price box and "See open times", and "(account confirmed)".
For the tick box it gets the whole wording in one piece, so nothing a tick stands for is out of
sight there.

## Parts

1. **The website and the server's words** (this pull request).
2. **The phone apps** (the second pull request): a host's screen has no price card and no "See
   open times"; her words, her accounts, then "Follow"; no "(account confirmed)", also not on
   the cards in search; "Time zone: America/New York"; a touch chooses a time and "Reserve"
   appears under the times; green days and blue choices. The booking screen has no "When", no
   "Price" and no host's-time line (also for a member's booking); the line in view stands
   without a dot; the tick box has two sentences with "Card terms" under it. The word "Reserve"
   and the two colours are written in the app itself, like its other buttons.

   Mine: an app shows the tick box in two parts only when the two parts together are, word for
   word, the wording the tick is recorded for; otherwise it shows that wording whole.

   The grey line "A live, private one-to-one video call. It is not recorded. You can cancel for
   free any time before the call starts." in the first card of the app's booking screen was left
   at first, then removed (decision 16).

## Not built, and why

- **The card sentence on the card page (decision 11).** Today a request cannot be made without
  the tick on the booking step: the tick and its wording's version are recorded when that step
  is sent, on the website and in the apps, and the card page opens only after it. Moving the
  agreement to the card page changes that order on the money path, so I explained it to the
  founder and asked first. Also: a card is kept for one call only and removed after it, so
  "keep card for future calls" would not be true unless saved cards are built.
- **"When" and the host's-time line on the request's own page and on the page of a call right
  now** are unchanged; decision 10 was about the booking step, and the member's booking step
  follows it.
- **The pages of a call right now and of a member's booking** keep their own headings and all
  of their points in view. The founder looked at the ordinary booking step only. A member's
  booking takes the month's money at that moment, and plans/75 (choice X) left it unfolded for
  that reason.
- **The tick box of a call that is paid for after the call** (`payAfterCardTermsWords`) is not
  shortened. It was not in the pictures.
- **Hiding the 14-day sentence from customers outside the United Kingdom and Europe.** The app
  knows a host's country, not a customer's.
- **A tick (✓) in place of "(account confirmed)".** Offered; the founder asked for the words to
  go and did not ask for a mark.
21. The card page has no first sentence any more (the founder, 14 December: "we can just remove
    that sentence all together"). "Almost there: enter your card to send the request." is gone;
    the page goes from its heading to the time, the price and "Your card". Mine: the same
    sentence of a time the host kept ("…enter your card to book the call.") is gone too; there
    the grey line and the button still say that the card books the call. I had said that the
    sentence tells a person who comes back later that nothing was sent; the founder decided.
    The server sends the apps an empty sentence, and neither the page nor the app draws an
    empty line (an app built before shows a small gap). One case keeps a sentence (Astra's
    point): a call now begun on the website while such calls are switched off for the apps has
    no card form in the app, so the app says "This request has not been sent yet. It still
    needs your card."
22. The grey line under "Your card" is gone as well (the founder, 14 December: "I thought we
    were removing that line?"). It read "Nothing is charged now. Your card is kept by Stripe
    for this booking only. The request is sent as soon as the card is saved." Nothing is lost:
    the first two are said on the booking step, in view and in its tick box, and the third is
    the button "Request to book". The same line of a kept time is gone too (mine); its button
    says "Save card and book the call". The card page is now: heading, time, price, "Your
    card", the card field, the button. The apps are sent an empty sentence and draw no line.
    **Left as it is:** the app's line "Enter your card by 5:10 PM. After that this unsent
    request ends by itself.", which the website never had: it is a fact said nowhere else.
23. No "at most" anywhere a person reads (the founder, 14 December: "It shouldn't be '$50.00 at
    most'… I want to avoid it everywhere in the App"). The price of a request reads "$50.00";
    a member's reads "30 minutes of membership time ($50.00)". Every other sentence with "at
    most" was reworded, website, apps and emails (the wording is mine): limits say "up to" ("A
    note can be up to 5,000 characters", "You can follow up to 300 hosts", "Your price can be
    up to $1,000.00 per 15 minutes", "for up to 6 hours"); emails about hosts say "no more than
    one every 20 hours"; a host's answer to a refund request says "Charge less: no more than";
    a refund that is too large says "Only $6.00 of this payment can still be refunded."
    **Not changed:** the Host Agreement, which says "at most" three times: a legal text gets
    new words only in a new draft that every host accepts again.
24. The app's line "Enter your card by 5:10 PM. After that this unsent request ends by itself."
    is gone too (the founder, 14 December, after seeing it on the iPhone: "remove the 'Enter
    your card by' line in the apps too"). The app's card step is now "Your card" and the
    button. Nothing changes in what happens: an unsent request still ends by itself after 30
    minutes, and a person who comes back too late reads "The time to enter a card for this
    request has passed. Nothing was sent." The server sends an empty sentence, so an app
    built before shows no words there either, only an empty line's space until it is updated
    (seen on the iPhone simulator, and Astra's one point).
25. In the phone apps the card is typed on the request's own screen, inside the "Your card"
    box, as on the website (the founder, 14 December, on a picture of the app's screen: "I think
    the card screen should be on this screen in the picture. just like the website"). Before,
    the box held only the button, and Stripe's own sheet slid up after it was pressed. Now Sam
    sees one line in the box (card number, expiry date, security code, postal code) and the
    button "Request to book" under it. The button can be pressed once the line is filled in.
    The line is Stripe's own field: the card goes from it to Stripe, and the app never sees
    the number. Stripe's sheet, with its own sentence "By providing your card information, you
    allow Creator Blvd to charge your card for future payments…", is no longer shown for a
    request (the tick box on the page before says what Sam allows). A card that is refused says what Stripe says ("Your card was declined."), as the
    website does, and Sam can type another. A bank that wants its customer to approve still
    shows its own page, and Sam comes back to the request. Nothing changes on the server.
    My choices, not asked: one line with a postal code (Stripe's sheet asked for country and
    ZIP; the website asks what Stripe decides per country); the field keeps Stripe's look in
    the app's colours. Not changed, because the founder spoke of this screen: the hold for a
    call ("Confirm your card") and a membership's month still open Stripe's sheet.
    The one change on the server: the page of an unsent request now carries Stripe's public
    key, so the app can set Stripe up before the field appears (the app's website part must
    be deployed before an app with this change is given to anyone).
    Not built: Apple Pay and Google Pay on this screen (the sheet did not offer them either).
    Astra's two points, both taken. First, on Android the field reads Stripe's key when it
    appears and would fail on a phone where Stripe was never set up: hence the key above.
    Second, Stripe's kit remembers only the card field made last. Say Sam leaves a request
    unsent, opens Maya's page from it, starts a second request, and goes back to the first:
    the first screen's field would no longer be the one Stripe reads. That screen now makes
    its field afresh when it comes back in front (what was typed in it before is gone). Tried
    on the iPhone simulator. Not tried on the Android phone, which was not plugged in: this
    must be tried there, both the plain case and the second one, before an Android build
    goes to anyone.
    CodeRabbit's point, taken: a request's screen that is not in front holds no card field
    (on Android the kit forgets the newest field when any field is taken away). Sam's typed
    card is therefore gone when he leaves the screen and comes back.
26. The grey paragraph under a request that was sent is gone, on the website and in the apps
    (the founder, 14 December, on a picture of the app: "remember we said to not include these
    text"). It read: "This is a request, not a reservation. Other people may ask for the same
    time, and the host chooses. Nothing is held on your card unless you are accepted. If you
    are, $50.00 is held on it 2 days before the call (or immediately, if the call is sooner).
    Your bank shows a held amount as pending: that is a hold, not a charge. You are charged
    after the call." The page before already says how the card is held and charged. Sam now
    reads "Sent. Waiting for the host's answer.", the time, the price, "You will hear by…" and
    the button "Take this request back". The same words stay in the email Sam gets when Maya
    accepts. docs/for-the-lawyer.md, section 75.
27. The button "Take this request back" reads "Cancel request" (the founder, 14 December: "'Take
    this request back' sounds so childish"). The question before it keeps its sentence, with
    the answers "Cancel request" and "Keep it". The sentences that go with it follow: "You
    cancelled this request.", "The customer cancelled this request.", "Your request was
    cancelled. Nothing was held or charged.", "You can cancel the request for free at any time
    before it is accepted.", "This request can no longer be cancelled." Nothing changes in
    what happens: cancelling a request that was not accepted yet is free. Not changed: the
    Payment Terms still say "take the request back" (their next draft), and "take back" where
    it means something else (a bank taking money back, a host taking an offer back).
28. On Sam's page of a request, Maya's picture and name stand under the title "Call request
    to Maya" and lead to her page (the founder, 14 December: "maybe just Maya's profile is
    linked there with her icon? (should be on top instead of bottom…)"). The line "Open the
    host's page" at the bottom of the app's screen is gone. The website's page gets the same
    line under its title. The picture is shown only while her page is open to everyone;
    otherwise the first letter of her name. My choice: the name is underlined, as links are.
29. "Report Maya" and "Block Maya" are no longer on Sam's page of a request that waits (the
    founder, 14 December: "it is strange to have those on that page. maybe 'Block Maya' on
    Maya's profile page?"). Maya's page, which already had "Report this page" at its end, now
    has "Block Maya" beside it, on the website and in the apps, for anyone signed in who is
    not Maya and has not blocked her yet; the app asks "Maya and you will have no more calls
    with each other…" first, as before. My choices, not asked: (a) both stay on the request's
    page once Maya has accepted and there is a call, because a report made from there names
    that call; (b) both stay there while Maya's page cannot be opened by everyone (she hid
    it, was paused, or closed her account), because the request is then the only place left
    to report or block her; (c) Maya's own view of Sam's request keeps both, since Sam has no
    page; (d) blocking from her page needs no request first (the website already allowed
    blocking anyone by its form). Not changed: the call's own pages.
    Astra's points, taken: only a host whose page anyone may open can be blocked from her
    page (a guessed or hidden name makes no block); someone blocked from her page stands in
    the list of blocked people under her host name, never her account name; with a block
    between the two, the request keeps its own "Report" and "Block" and shows no picture;
    the app forgets the feed it kept. Not taken: an app from before this change shows no
    "Block" for a waiting request and has none on her page. No app has gone to a store yet,
    so there is no such app in anyone's hands; the server and the apps go out together.

## Changed on 18 December 2026 (the founder)

- Someone who is not signed in has no "Sign in to follow" button on her page: "customers are
  not interested in following, they are interested in booking the host for a call, so I want
  to keep them focused on that." Signed in, "Follow" stands where it stood.
- Someone who is not signed in sees none of her posts either (plans 103 and 144 say the same).
  It stays one page with one address: signed in, the same page also has "Follow" and her posts
  at the bottom. Not built: a second, separate profile page (two addresses for one host).
- The calendar box is headed "Book a one-on-one call with Maya Lopez" in place of "Maya
  Lopez's availability". The two other headings stay ("Or ask for a call later", and the one a
  member reads).
- Her intro video (plan 136) is shown to everyone, signed in or not.

## For the lawyer

docs/for-the-lawyer.md, section 75.
