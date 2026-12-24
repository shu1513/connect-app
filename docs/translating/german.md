# German: how this app speaks

For whoever writes or checks the German sentences in `src/words/de/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to German.
The choices here are Claude's, of 24 December 2026, until the founder or a German reader says otherwise.

## The voice

- **"du", never "Sie".** The app speaks to creators and their followers the way Instagram and TikTok do.
  Lower case: "du", "dein".
- Short, whole sentences. No "bitte" in front of every request; one where English says "please".
- No explaining text that English does not have.

## Words that are fixed

| English | German | Why |
| --- | --- | --- |
| call | Anruf | never "Call", never "Gespräch": it is a video call that rings |
| host | Host | the role's name; "Host-Seite", "Host-Vereinbarung" |
| account | Konto | |
| sign in / sign up | anmelden / registrieren | "Konto erstellen" on the button |
| email (the address) | E-Mail-Adresse | "E-Mail" alone on a short field label |
| link | Link | |
| second step | zweiter Schritt | the code after the password |
| held (money, before it is taken) | vorgemerkt | the bank's own word; never "bezahlt", and not "reserviert", which is for a time |
| taken (money) | abgebucht | |
| cancel (a held payment) | stornieren | "kündigen" is for a membership |
| member / membership | Mitglied / Mitgliedschaft | |
| project / contribution | Projekt / Beitrag | |
| tip (in a record) | Trinkgeld | |
| unlink | trennen | "Google Kalender trennen?" |
| block / unblock | blockieren / Blockierung aufheben | |
| ID | Ausweis | "Ausweis bestätigen" |
| payouts | Auszahlungen | |
| sign out | abmelden | |

The founder's English wording rules hold in German too, and are written here as each part of the app
is moved: before a call, money is "held" and a card is "confirmed", never "paid"; a customer is never told
a request was "declined"; a call is never "free"; the fee is named by what it is for.

## How things are written

- **The app's name is never joined to another word.** "dein Konto bei {app}", "Passwort für {app}";
  not "{app}-Konto": the name has two words ("Creator Blvd-Konto" reads wrongly).
- **A button or link that a sentence names is quoted in German quotation marks, with exactly the
  button's German words:** „Passwort vergessen?“, „Konto erstellen“. Where the English sentence has a
  blank for it ({button}, {switch}), the blank is kept and the app fills it in.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the
  documents themselves are in English. The short names at the foot of a page are German.
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome" stay as they are.
- **The label of a tick box is written from the person's side, without a verb form that addresses anyone:**
  "Vor meinen Anrufen eine Erinnerung per E-Mail erhalten", not "Schickt mir …".
- A sentence that accepts documents says "stimmst du … zu" and, for a new version, "der neuen Fassung".
- A plural has the two German forms: `{n, plural, one {# Minute} other {# Minuten}}`.
- Three dots for "busy" are one sign, as in English: "Wird gespeichert…".
