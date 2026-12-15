# Plan 123: Hours for members in blue, a button to add them, and the month's total

## For the founder: what this is

Maya is a host. She offers a membership: $20.00 for 15 minutes, 2 hours a month.

1. **Blue for members.** On her calendar "Available hours", hours that everyone can book are
   green. Hours that only her members can book are now **blue**. The small word "Members" stays
   on the block, and the line of colours under the calendar now also says "Members only".

2. **Radio buttons.** When she adds hours, the box asks "Who can book" with two choices:
   "Everyone" and "Members only". Before, it was a tick box. What "Members only" means is said
   under the two choices once she chooses it.

3. **A button in the Membership box.** On her Hosting page, under "Time included each month",
   there is a button "Add hours just for members". It opens her calendar. Over the calendar a
   blue line says "Hours you add now are for your members only, shown in blue." She drags or
   clicks on the calendar as always, and what she adds is for members, until she saves. Beside
   the button on Hosting: "You have 1 hour a week just for members."

4. **The month's total while she types.** Under the two fields: "Members pay $160.00 a month.
   Your regular price for 2 hours is $200.00." It changes as she types the price or chooses the
   time. Before, she saw the total only on the next page.

All four are on the website and in the phone apps.

## What the founder said (14 December 2026)

- "members only hours have a color distinction yes? for example blue instead of green?"
- "should they also be able to do it here in the picture too? after that time included each
  month." (The picture was the Membership box on Hosting.)
- "maybe we should also have a total price for the per month membership the host can see when
  setting it"
- "when hosts select to add their time slots, they can select normal time slots or member only
  time slots. should we use radio button? what do you think?"
- To the builder's proposal for the first three: "Yes, build all three".
- When the builder's first version opened the box with "Day", "From" and "To" from that button:
  "I thought that we agree not to use this way to set the time slots and just use drag and
  click way on the actual calendar. remember?" (Plan 94, 7 December 2026: a real calendar to
  click and drag on replaces the form.) So the button now opens the calendar itself, and no
  box.

## The builder's choices (not asked, say if you want them otherwise)

- **Which blue.** Light blue with dark blue words (#bfdbfe and #1e3a8a), the same strength as
  the green. A date with its own hours keeps its dashed edge, in blue.
- **One place for hours, not two.** The Membership box does not get its own fields for hours.
  It gets a button that opens the calendar. Two places could disagree, and the box cannot show
  what is already on her calendar.
- **The button is there only when it works.** Members-only hours can be saved only by a host
  whose membership is on (or who already has such hours). That rule is older and is unchanged.
  So a host who is setting a membership up for the first time does not see the button yet. It
  appears right after she saves.
- **The count is of her usual week.** "You have 1 hour a week just for members." counts the
  hours that repeat every week. Members-only hours on a single date are not counted. The line
  is left out when the count is zero.
- **The second sentence of the total is left out when it says nothing new**: when her member
  price is the same as her regular price, or she has no regular price.
- **The total says nothing while "Offer a membership" is not ticked.** Switching off keeps the
  price and the time she has, whatever the two fields hold.
- **The total says nothing for a price that is no amount** ("abc", or more than two places
  after the point). The next page says what is wrong, as before.
- **The hint under "Members only" shows only once it is chosen.** One sentence less for
  everyone who is adding ordinary hours.
- **In the apps the two choices under "Repeat" are round as well.** They were square ticks that
  behaved like radio buttons. Now both pairs in that box look the same.
- **A member booking a call still sees a star** on members-only times. Not changed.

## How it is built

- `src/components/hours-grid.tsx` (website) and `mobile/src/hosting/hours-grid.tsx` (apps):
  the two looks, the colour key, the two radio buttons, and `startMembers`: a line over the
  calendar, and new hours start as "Members only", until she saves.
- `/host/calendar?members=1` and, in the apps, `/hosting/calendar` with `members=1`.
- `src/lib/home/membership-total.ts`: the total's sentence, one function for the website's
  form (`src/components/month-total.tsx`) and the app's screen. It is only shown. The page
  that confirms works the amount out again on the server.
- `src/lib/membership/host-page.ts`: `memberHours` (null for a host who may not keep such
  hours, by `mayKeepMemberHours`). The app's door sends the button's words and the line, and
  her regular price for the total.
- No change to the database, to what is saved, or to who may book what.

## Not built

- Nothing asked for was left out.
- **Open for the founder:** the small box that opens after every drag or click still has the
  two time fields "From" and "To", and the button "Add hours" under the calendar still opens
  that box with a "Day" list (both from plan 94, the builder's choices then: a way for someone
  who cannot drag, such as a person who uses only a keyboard). Whether these stay is asked.
- A price she typed and has not confirmed is not carried along when she presses "Add hours just
  for members" and later comes back by a link. Nothing was saved at that point; the browser's
  Back button keeps it. Carrying it along would need the form to remember a draft, which nobody
  asked for.
- An app that was installed before this shows the old tick box and green blocks. It keeps
  working: nothing it reads was taken away.
