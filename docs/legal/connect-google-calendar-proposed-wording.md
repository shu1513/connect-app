# Connect Google Calendar: proposed wording for the Privacy Policy

Written on 17 December 2026 by the builder, for plan 145, part 3
(`plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md`; decision 5 of that
plan's overview: a new draft of the privacy text, and the lawyer's look before Google is
asked). **Nothing here is in force, and none of it was written or checked by a lawyer.** It is
proposed wording for the Privacy Policy in `src/legal/documents/privacy-policy/`, for a lawyer
to read and correct.

**Why it is here and not in the app.** The live privacy page is not changed by this part. A
change to it is a new version, made once, on purpose, with the lawyer's words. The feature
itself is built and switched off: nobody can connect a calendar until the founder switches it
on, and before that Google checks that the privacy page says what is written below (plan 145,
decision 2).

**Why the page has to carry more than usual.** The founder's rule of 17 December 2026 is that
no screen carries a sentence that explains a rule. So the Account page shows the button
"Connect Google Calendar" and nothing under it. The two sentences the plan first had on that
page are here instead, in sections 1 and 4: what Connect can and cannot do in a person's
Google Calendar, and that a person can also remove Connect in their Google account. The
privacy page is then the only place where a person reads them.

The open questions behind this wording are in `docs/for-the-lawyer.md`, section 91.

**The names.** The documents say "Connect"; the app is shown as "Creator Blvd", and the
calendar it makes in a person's Google Calendar is named after the app (section 63 of the
lawyer's file is about the two names). The wording below says "Connect" for the service, as
the documents do, and "Creator Blvd" only for the calendar's name.

## 1. Section 2.3, "What we get from others": a new point

> - **From Google, when you connect your Google Calendar:** a key that lets Connect write into
>   one calendar, and nothing else. When you press "Connect Google Calendar" and allow it on
>   Google's own screen, Connect makes a calendar of its own, named "Creator Blvd", in your
>   Google Calendar, and adds your booked calls to it. Connect asks Google for this one
>   permission only. It cannot see, change or delete anything else in your Google Calendar:
>   not your other calendars, and not your other entries. Connect reads nothing from your
>   calendar, not even the entries it wrote there. We do not learn, and do not keep, the
>   address of the Google account you connected; it can be another account than the one you
>   sign in with.

## 2. Section 2.2, "What is made when you use Connect": a new point

> - **For a connected calendar:** which service it is (Google); the number of the calendar
>   Connect made there; the key Google gave us to write into it; when you connected, and,
>   if Google stopped accepting the key, since when; and, for each call, the number of the
>   entry we wrote, the start time we wrote it with and when Google confirmed it, so that we
>   can move the entry when the call is moved and remove it when the call is cancelled.

## 3. Section 3, "What we use it for": a new point, and what an entry holds

> - **To keep your booked calls in your own calendar.** When a call of yours is booked, moved
>   or cancelled, Connect writes, moves or removes its entry in the calendar it made for you.
>   This happens by itself, usually within a minute. An entry holds: a title with the other
>   person's name ("Call with Maya Lopez (Creator Blvd)"), the start and the end of the call,
>   the web address of the call's page, and one sentence saying that the call is moved or
>   cancelled on Connect. It holds nothing about money, nothing of a note written with a
>   request, and never the other person's email address. An entry has no guests, so Google
>   invites nobody. We use the key for this and for nothing else: not for advertising, and not
>   to learn anything about you. Deleting an entry in your Google Calendar changes nothing
>   about the call itself; Connect does not put the entry back.

A sentence Google asks apps to state, to be checked against Google's own page before it is
used (it is written here from memory):

> Connect's use of information received from Google APIs adheres to the Google API Services
> User Data Policy, including the Limited Use requirements.

## 4. Section 9.1, "What you can do yourself": a new point

> - **Unlink your Google Calendar** on your Account page, on the website or in the app. Connect
>   then removes the entries of your coming calls from the calendar it made, and deletes its
>   copy of the key, so it can write nothing more. Entries of calls that are over stay in your
>   calendar, and so does the calendar itself, until you remove them in Google Calendar.
>   Unlinking does not take Connect off the list of apps in your Google account: Connect holds
>   no key any more, but Google still lists it. You can also remove Connect in your Google
>   account yourself, under the apps that have access to your account. That takes away
>   everything you allowed Connect at Google, so it also ends signing in to Connect with Google
>   and, for a host, the connection to a YouTube channel.

## 5. Section 4.1, "Other users", and section 4.3, "Companies that work for us"

For section 4.1, so that the other person of a call knows:

> - **Your name in another person's calendar.** The person you have a call with can keep that
>   call in their own calendar. If they have connected a Google Calendar, Connect writes an
>   entry there that names you ("Call with Tom Baker (Creator Blvd)") with the time of the
>   call. Your email address is never in it.

For the table in section 4.3, the line for Google gets one more purpose:

> | Google | ... ; writing a person's booked calls into the calendar Connect made in their Google Calendar, when they connected it | What section 2.3 says; for an entry: the title with the other person's name, the time of the call, and the web address of the call's page |

## 6. Section 8, "Security": a new sentence

> The key to a connected calendar is kept locked: it is stored in a form that cannot be read
> without a secret that is kept outside the database. Our staff do not see the key.

## 7. Section 7, "How long we keep it": a new point

> - **A connected calendar:** the key and the list of entries we wrote are kept until you
>   unlink, and are deleted when you do. If you delete your account, they are deleted with the
>   rest of your details. If Google stops accepting the key (because you took the permission
>   away at Google, or Google ended it), Connect keeps the key it can no longer use until you
>   connect again or unlink.

## Outlook (plan 145, part 4): the same points, where they differ

Written on 17 December 2026 with part 4 (`plans/145-calls-in-your-own-calendar/04-connect-outlook.md`).
Open questions: `docs/for-the-lawyer.md`, section 91, questions 20 to 22.

For section 2.3, beside the point about Google:

> - **From Microsoft, when you connect Outlook:** a key that lets Connect add entries to your
>   Outlook calendar. When you press "Connect Outlook" and allow it on Microsoft's own screen,
>   Connect adds your booked calls to your main calendar. Microsoft has no narrower permission
>   than the one its screen names, which would also allow reading and changing your calendar.
>   Connect does not use it for that: it adds, moves and removes only the entries of your own
>   calls, and reads nothing from your calendar. We do not learn, and do not keep, the address
>   of the Microsoft account you connected.

For section 2.2: the same as for Google, with "which service it is (Google or Microsoft)",
no number of a calendar for Outlook, and "when the key was last used".

For section 3: the same entry (the other person's name, the time, the address of the call's
page; nothing about money, and nobody's email address). You can have one calendar connected:
connecting Outlook replaces Google Calendar, and the other way round, and we ask the earlier
service to take the coming entries out. If it does not answer, an entry can stay there, and
you remove it yourself.

For section 9.1: "Unlink" on your Account page always deletes our copy of the key, and asks
Microsoft to remove the entries of your coming calls. If Microsoft does not answer, an entry
can stay in your calendar, and you remove it yourself. You can also remove Connect at account.microsoft.com, under the apps
you have given access.

For section 7: Microsoft replaces the key every time it is used. We keep only the newest,
and use it at least once a month so that it does not run out.

## Apple Calendar (plan 145, part 5): the same points, where they differ

Written on 17 December 2026 with part 5 (`plans/145-calls-in-your-own-calendar/05-icloud.md`).
Open questions: `docs/for-the-lawyer.md`, section 91, questions 23 to 25.

For section 2.3, beside the points about Google and Microsoft:

> - **When you subscribe in Apple's Calendar:** nothing from Apple. We receive no key, no
>   password and no address of your Apple account. When you press "Subscribe in Apple
>   Calendar", we make a private web address for you and hand it to your Calendar app, which
>   then fetches the list of your booked calls from us from time to time. If you keep the
>   subscription in iCloud, Apple's servers fetch it for you.

For section 2.2: a fingerprint of that private web address (not the address itself), and
when the list was last fetched.

For section 3: the list holds your booked calls, the coming ones and those of the last 12
months: for each, the other person's name, the time, and the address of the call's page.
Nothing about money, and nobody's email address. **Anyone who has the private web address
can read this list, so do not pass it on.** A change to a call shows in your calendar when
Apple's Calendar next fetches the list, which Apple times. A call whose invitation already
reached you by email is not on the list: it stays with the emails, which also carry its
changes.

For section 9.1: "Unlink" on your Account page ends the private web address for good. We
cannot remove the subscription from your Calendar app: remove "Creator Blvd" there yourself.
If your Calendar stops fetching the list for 14 days, we treat it as no longer connected.

## What the builder is unsure about

- **The last sentence of section 7.** A key Google no longer takes is kept until the person
  connects again or unlinks. The Account page then reads "Your Google Calendar is no longer
  connected." with the button "Connect again", and offers no "Unlink" there. Whether such a
  key should be deleted by itself after some time is a question for the lawyer (section 91).
- **The sentence about Google's "Limited Use"** is from memory and must be read on Google's
  page ("Google API Services User Data Policy") before it is used.
- **Whether Google counts this one permission as "sensitive"** is not known (plan 145, "What
  I could not find out"). If it does not, the "Limited Use" rules may not apply; the wording
  above is written as if they do.
- **One case of a passed-on link**, for the lawyer to know, not for the page: when a person
  starts connecting in the phone app and hands Google's page to somebody else, who allows it
  with their own Google account, the first person's calls are written into the second
  person's calendar. The first person gives away their own call times and the names of the
  people they have calls with; the second person had to press "Allow" on Google's screen.
