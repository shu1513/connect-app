# Dutch: how this app speaks

For whoever writes or checks the Dutch sentences in `src/words/nl/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Dutch.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"je", never "u".** The app speaks to creators and their followers the way Instagram and TikTok do.
  "je" and "jij" for the person, "je" for "your" ("je account"); "jij" and "jouw" only where the word is
  stressed ("zodat alleen jij weer kunt inloggen", "Ben jij dit niet?").
- Dutch as written in the Netherlands, with words a reader in Belgium knows too ("agenda", "e-mail", "inloggen").
- Short, whole sentences. No "alsjeblieft": English "please" is left out, as Dutch apps do
  ("Probeer het opnieuw.").
- No explaining text that English does not have.

## Words that are fixed

| English | Dutch | Why |
| --- | --- | --- |
| call | gesprek | the phone's own word (telefoongesprek, "videogesprek" on Instagram and WhatsApp); never "meeting", "afspraak" or "call". "oproep" reads wrongly for a call that is booked ("een oproep boeken") |
| video call | videogesprek | |
| one-on-one | één-op-één | |
| host | host | the role's name, as on Airbnb; "hosts", "hosten", "hostpagina", "hostprofiel", "hostovereenkomst" |
| customer | klant | |
| account | account | "je account", "accountpagina" |
| sign in / sign up | inloggen / registreren | never "aanmelden", which means both in Dutch. "Account aanmaken" on the button, "Maak een account aan" in a sentence |
| sign out | uitloggen | |
| email (the message) | e-mail | "Mail me …" on a tick box, "Mail naar {supportEmail}" for "write to" |
| email (the address) | e-mailadres | also on the field's label |
| password | wachtwoord | "Wachtwoord vergeten?" is the link's name, quoted with its question mark |
| link | link | |
| second step | tweede stap | the code after the password |
| held (money, before it is taken) | vastgehouden | Dutch banks say "gereserveerd" for this, but "reserveren" is kept for a time, as the founder's rule asks; never "betaald" |
| taken (money) | afgeschreven | the bank's own word; also for "charged" ("er is niets afgeschreven") |
| paid back | teruggestort | "teruggestort op je kaart" |
| cancel (a held payment, a request, a call) | annuleren | |
| cancel (a membership) | opzeggen | "opzeggen of hervatten" |
| member / membership | lid / lidmaatschap | |
| project / contribution | project / bijdrage | |
| tip (in a record) | fooi | |
| connect / unlink | koppelen / ontkoppelen | "Google Agenda ontkoppelen?" |
| calendar | agenda | "Google Agenda", "Apple Agenda", "Outlook": as Google, Apple and Microsoft write them |
| block / unblock | blokkeren / deblokkeren | "Deblokkeren" fits a button; "Gedeblokkeerd." |
| ID | ID | "Je ID", "Je ID bevestigen"; the page's short name is "Identiteitscontrole" |
| payouts | uitbetalingen | |
| request | verzoek | |
| ratings | beoordelingen | |
| notifications / reminder | meldingen / herinnering | |
| terms | voorwaarden | "Betalingsvoorwaarden", "privacybeleid" |
| paused | gepauzeerd | |
| follow | volgen | "Hosts die je volgt" |

The founder's English wording rules hold in Dutch too, and are written here as each part of the app
is moved: before a call, money is "vastgehouden" and a card is "bevestigd", never "betaald"; a customer is
never told a request was "afgewezen"; a call is never "gratis"; the fee is named by what it is for.

## How things are written

- **The app's name is never joined to another word.** "je account bij {app}", "de app van {app}",
  "de website van {app}"; not "{app}-account" or "de {app}-app": the name has two words.
- **A person's name stands in its plain form, after a preposition:** "een gesprek met {host}",
  "{amount} voor {host}", "boeken bij {host}". Never a possessive "s" on a blank.
- **A button or link that a sentence names is quoted in single Dutch quotation marks, with exactly the
  button's Dutch words:** ‘Wachtwoord vergeten?’, ‘Account aanmaken’. Where the English sentence has a
  blank for it ({button}, {switch}, {forgot}), the blank is kept inside the marks: ‘{button}’.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the
  documents themselves are in English. They stand after a colon, so no article or ending is needed:
  "ga je akkoord met deze documenten: … en …"; for a new version "met de nieuwe versie van dit document: …".
  The short names at the foot of a page are Dutch.
- **Pressing:** "drukken op" in a sentence the website and the apps share; "Tik op" in a sentence only
  the apps say.
- **A button is an infinitive, the thing first:** "Opslaan", "Wachtwoord wijzigen", "Je ID bevestigen".
  A heading or an invitation speaks to the person: "Kies een nieuw wachtwoord", "Word host".
- **The label of a tick box asks the app, from the person's side:** "Mail me een herinnering vóór mijn
  gesprekken" ("me", "mijn", "ik"). "vóór" has its accents where it means "before".
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "App Store", "Google Play" stay as they are.
  "Facebook-account" has a hyphen; compounds with "host" are one word.
- A plural has the two Dutch forms: `{minutes, plural, one {# minuut} other {# minuten}}`. "uur" does not
  change after a number: `one {# uur} other {# uur}`.
- A date from the device follows "op": "Voor je gesprek op <when></when>."
- Three dots for "busy" are one sign, as in English. A short busy label on a button is the infinitive:
  "Opslaan…", "Inloggen…"; a longer one is a whole sentence: "Je account wordt aangemaakt…".
