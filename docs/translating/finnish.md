# Finnish: how this app speaks

For whoever writes or checks the Finnish sentences in `src/words/fi/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Finnish.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"sinä", never "te".** The app speaks to creators and their followers the way Instagram and TikTok do
  in Finnish. The pronoun is mostly left out; the verb and the ending carry it: "Kirjaudu sisään", "tilisi".
- **No word for "please".** Finnish apps ask with the plain imperative: "Yritä uudelleen", not "Ole hyvä ja …".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Finnish | Why |
| --- | --- | --- |
| call | puhelu ("videopuhelu" where English says "video call") | a call that rings; never "tapaaminen" or "keskustelu" |
| host | isäntä | the word Zoom and other apps use for the role; "isäntäsivu", "isäntäprofiili", "isäntäsopimus"; to host is "isännöidä", hosting is "isännöinti" |
| customer | asiakas | |
| account | tili | the Account page is "Tili-sivu" |
| sign in / sign up | kirjaudu sisään / rekisteröidy | "Luo tili" on the button |
| sign out | kirjaudu ulos | |
| email (the address) | sähköpostiosoite | "Sähköposti" alone on a short field label; the message is "sähköposti" or "viesti" |
| link | linkki | |
| password | salasana | |
| second step | (kirjautumisen) toinen vaihe | the code after the password; "Vielä yksi vaihe" |
| held (money, before it is taken) | katevaraus ("Kortillasi on katevaraus") | the bank's own word on a statement; never "maksettu", and not "varattu", which is for a time |
| taken (money) | veloitetaan / veloitettu | |
| cancel | perua ("Peruttu", "peruminen") | for a held payment and a membership alike |
| paused (an account, a membership) | tauolla | mild, as English "paused"; not "jäädytetty" (suspended) |
| member / membership | jäsen / jäsenyys | |
| project / contribution | projekti / tuki | never "lahjoitus" (a donation: collecting donations needs a permit in Finland) |
| tip (in a record) | tippi | the everyday word, as delivery apps write it; "juomaraha" is dated |
| unlink | irrota | the question is "Irrotetaanko Google Kalenteri?"; connect is "yhdistä" |
| block / unblock | estä / poista esto | as Instagram writes them |
| ID | henkilöllisyys | "Vahvista henkilöllisyytesi" |
| payouts | tilitykset | |
| rating | arvio | "Saamasi arviot" |
| one-on-one | kahdenkeskinen | |
| terms | ehdot | |
| time zone | aikavyöhyke | |

The founder's English wording rules hold in Finnish too: before a call, money is "held" (katevaraus), never
"paid"; a call is never "ilmainen"; a customer is never told a request was "hylätty".

## How things are written

- **Quotation marks are ” ”** (the same sign opens and closes): ”Luo tili”.
- **A blank never gets a case ending.** Finnish would decline the name ("Mayan kanssa", "Creator Blvdissä"),
  and the app cannot. So a noun beside the blank carries the ending and the blank stays in its plain form:
  "palvelussa {app}", "palveluun {app}", "sovelluksessa {app}", "isännän {host} kanssa", "isännälle {host}",
  "osoitteeseen {email}", "painiketta ”{button}”", "valinnan ”{switch}”". Or the sentence is turned so the
  blank is the subject: "{app} tarkistaa tätä.", "Kirjautumistapasi on {service}".
- **The app's name is never joined to another word**: "tili palvelussa {app}", not "{app}-tili".
- **A button or link that a sentence names is quoted with exactly its Finnish words**: ”Unohtuiko salasana?”,
  ”Luo tili”. Where English has a blank for it, the blank is kept inside ” ”.
- **The names of the legal documents stay English** ("Terms of Service"), so they stand after a colon, where
  no ending is needed: "…hyväksyt nämä asiakirjat: <first>{first}</first> ja <second>{second}</second>."
  For a new version: "hyväksyt näiden asiakirjojen päivitetyt versiot: …". The short names at the foot of a
  page are Finnish ("Ehdot", "Isäntäsopimus").
- **The label of a tick box is a noun phrase from the person's side**, addressing no one: "Muistutus
  sähköpostiin ennen puheluitani", not "Lähetä minulle …".
- **A plural has two forms**, the second in the partitive: `{n, plural, one {# minuutti} other {# minuuttia}}`.
- **A bare date** (`<when></when>`) stands after the verb with no word before it: "veloitetaan <when></when>".
- A range of numbers has an en dash: "2–50 merkkiä".
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook", "App Store", "Google Play" stay as
  they are and may take an ending where the sentence is ours ("Facebookilla", "App Storessa"). Google's calendar
  is "Google Kalenteri", Apple's is "Applen Kalenteri". The sign-in buttons are "Jatka Google-tilillä" and
  "Jatka Facebook-tilillä".
- **"Account number" (of a Facebook account) is "tilin tunniste"**, never "tilinumero", which is a bank
  account number.
- Three dots for "busy" are one sign, with the passive: "Tallennetaan…".
- Finnish words are long: a button says the verb and its object and nothing more ("Lähetä linkki").
