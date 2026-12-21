# Plan 156: "Propose another time" in its own box

The founder, 21 December 2026, looking at the phone app after pressing "Propose another time" on a request:

1. "the 'Your open hours are already...Los Angeles' seems unnecessary right?"
2. "is this format the best with 'Close(propose another time)', everything on the same screen. or better to have
   propose another time in a pop up or different screen?"
3. About the website, where I had first said the form could stay under the request: "doesn't it seem awkward or
   strange, after clicking this button 'propose another time' you sort of don't expect the main screen to change?"

Astra was asked too, and said the same on the first two points. The founder's answer to both: "Yes, build it".

## What is built

Hanna has a request from Maya and presses "Propose another time".

- **Website.** A box opens over the page, as the box of "Decline" does. Its title is "Propose another time to Maya
  Check", with the time Maya asked for under it, and "Close" at the right. The list behind it does not move. On a
  computer the box is wide; on a phone-width browser it fills the screen. "Close", the Escape key and a press beside
  the box close it and send nothing. What she marked is still there when she opens it again.
- **Phone apps.** A screen of its own opens, with the same title, the phone's usual way back, and "Send to Maya
  Check" at the bottom. The button "Close (propose another time)" is gone. After sending she is back where she came
  from, and that screen says "Sent. …".
- **Over the calendar, everywhere.** The two sentences are gone. In their place: the month with the time zone's plain
  name under it ("Pacific Time (Los Angeles)"), and the key, which moved up from under the calendar: green "Your
  open hours", orange "Extra time for Maya Check". Under the calendar, while nothing is added, one line says how:
  "Tap the calendar to add extra time." ("Drag on the calendar …" with a mouse), in the place of "No other times
  added.". (The key first read "Your open hours, included" and "Tap to add a time for Maya Check"; the founder,
  the same day: "I wonder if this is the right way of saying it. Maybe just 'My open hours' and 'time made just
  for {customer name}' (I would like a better way to say this)", and then "do what you think is the best".)
- **The note.** A field that is simply there ("Add a note (optional)"), with no "Add a note" to press first, as the
  founder chose for "Decline".
- **An invitation** ("Invite" under "Earlier requests") uses the same form, so it opens the same box and the same
  screen, titled "Invite Maya Check".
- **Moving a booked call** uses the same calendar, so it lost its two sentences as well, for the host and for the
  customer (his key: "Hanna's open hours" and "When you are free"; under the calendar "Tap the calendar to mark
  when you are free.").
- **Leaving with something marked, in the apps.** The app asks first: "Leave without sending? The times you marked
  will be lost." with "Stay" and "Leave". Also on the screen that moves a booked call. (Astra's point: until now the
  marks were lost without a word.)

## Which points are whose

The founder's: the first sentence goes; the form is not on the list's own screen, on the website and in the apps.

Mine (the founder may overrule each):

- The second sentence ("Tap the calendar to add another hour, for this person only") goes too. How a time is added
  is said by the line under the calendar while nothing is added.
- The key's words: "Your" (not "My": every screen speaks to her as "you") and "Extra time for …".
- The time zone stays on show, as a short name under the month. A host who travels has to know which clock the
  calendar runs on.
- The note is a plain field in this form too.
- The website keeps what she marked when the box is closed, and asks nothing. The apps ask, because their screen
  cannot keep it.
- The website's box, not a page of its own: the list is still there behind it, and it matches "Decline".
- The sentence under "Send to …" ("Their request for this time ends at once. They have 24 hours to choose …") stays:
  sending cannot be undone, and this says what it does.

## What is not built, and why

- **"Propose another time" on the website with JavaScript switched off.** The box is opened by the page's script, as
  the box of "Decline" is. Until now the form unfolded without it. Such a host uses the app or another browser.
  ("Accept" still works without script.)
- **The website does not ask before the box of an invitation is left by going to another page.** What she marked is
  kept while she stays on the page; leaving the page loses it, as any form on a website does.
- **Phone apps installed before this change** keep the old look (the two sentences, the form under the request): the
  server still sends them their words. They show the key's new words under the calendar.
- **An app newer than its server** (for the minutes of a release): "Propose another time" then says the calendar
  could not be loaded, because the screen's words come from the server. The server goes first, as always.
- **The app does not check that a time zone's name is a real one** before drawing the calendar (Astra's read, point
  4). The name comes from Connect's own server, which only ever stores real ones; no other screen of the app checks
  it either.
- **Marked times are not thrown away when a waiting request turns into one she can only invite** while the app's
  screen is open (CodeRabbit's read). The title then changes to "Invite Maya Check", and "Send to Maya Check" sends
  her times as an invitation. That is what she would do next anyway; emptying the form would cost her the marks.
- **Android was not looked at**: no Android phone was connected. The screen uses only parts the other screens use.
