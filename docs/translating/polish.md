# Polish: how this app speaks

For whoever writes or checks the Polish sentences in `src/words/pl/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Polish.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"ty", never "Pan/Pani".** The app speaks the way Instagram and TikTok do in Polish. Lower case: "ty",
  "twój", "ci".
- **No "proszę".** A plain imperative is polite in a Polish app: "Spróbuj ponownie", "Zaloguj się".
- **A sentence must fit anyone.** A Polish past-tense verb and many adjectives show whether the reader is a
  man or a woman ("zrobiłeś / zrobiłaś", "zalogowany / zalogowana"). Never write one about the reader. Use
  the present tense ("Nie pamiętasz hasła?", "Jeśli to nie ty"), the impersonal form ("Wylogowano cię",
  "Potwierdzono.", "Anulowano"), or a noun ("Adres potwierdzony", "Jeśli to nie twoja rejestracja").
  "We" in the past tense is fine ("Wysłaliśmy ci link").
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Polish | Why |
| --- | --- | --- |
| call | rozmowa ("rozmowa wideo") | the word Instagram, Messenger and FaceTime use for a call; never "spotkanie". Not "połączenie": that is the internet connection and what "Połącz" (connect) makes |
| host | gospodarz | the role's name, as on Airbnb and TikTok LIVE; "Zostań gospodarzem", "strona gospodarza", "umowa gospodarza". To host a call is "prowadzić rozmowę" |
| customer | klient | "Jako klient:" |
| account | konto | |
| sign in / sign up | zaloguj się / zarejestruj się | "Utwórz konto" on the button; "logowanie", "rejestracja" as nouns |
| sign out | wyloguj się | |
| email (the address) | adres e-mail | "E-mail" alone on a short field label; a message is "e-mail" too |
| link | link | |
| password | hasło | "Ustaw nowe hasło" for "choose a new password" |
| "Forgot password?" | Nie pamiętasz hasła? | present tense, fits anyone; every sentence that names the link quotes exactly this |
| second step | drugi krok logowania | the code after the password |
| book (a call) | umówić rozmowę | "zarezerwować" is kept for a time ("Reserve") |
| held (money, before it is taken) | zablokowane na karcie | the bank's own word ("blokada na karcie"); never "zapłacone", not "zarezerwowane". Always with "na karcie", so it is not read as a blocked person |
| taken / charged (money) | pobrane ("pobranie nastąpi…", "nic nie pobrano") | |
| cancel | anulować | a payment, a membership, a request, a call |
| paused | wstrzymane | an account, a membership; never "zablokowane" |
| member / membership | członek / członkostwo | the status "Member" is written "Członkostwo aktywne", which fits anyone |
| project / contribution | projekt / wpłata | "płatność" is each single payment |
| tip | napiwek | |
| connect / unlink | połącz / odłącz | "Odłączyć Kalendarz Google?" |
| block / unblock | zablokuj / odblokuj | "Zablokowane osoby" |
| follow | obserwować | "Obserwowani gospodarze" |
| ID | tożsamość | "Twoja tożsamość", "Potwierdź tożsamość"; the foot's link is "Weryfikacja tożsamości" |
| payouts | wypłaty | |
| rating | ocena | |
| request | prośba | |
| one-on-one | jeden na jeden | "rozmowy wideo jeden na jeden" |
| terms | warunki | in a sentence; the foot's short link to the Terms of Service is "Regulamin" |
| press / tap | kliknij | one verb on the website and on a phone |

The founder's English wording rules hold in Polish too: before a call, money is "zablokowane na karcie",
never "zapłacone"; a customer is never told a request was declined; a call is never "darmowa" or
"bezpłatna"; the fee is named by what it is for.

## How things are written

- **Quotation marks are „ ”** (low opening, high closing). A button or link that a sentence names is quoted
  with exactly the button's Polish words: „Utwórz konto”, „Nie pamiętasz hasła?”. A quoted link is led in by
  "opcji" where that reads better: "użyj opcji „Nie pamiętasz hasła?”".
- **A blank never gets an ending.** Polish declines names, and the app cannot. So a sentence is built so
  that the name stands in its plain form:
  - a person's name as the subject or after a colon: "rozmowę, którą poprowadzi {host}",
    "{amount}, gospodarz: {host}", "Witaj, {name}." Never "z {host}", "dla {host}", "od {host}".
  - the app's name after "w" or after a noun: "konto w {app}", "aplikacja {app}", "strona internetowa {app}".
  - "przez {service}" for signing in ("Logowanie przez {service}"); the same with the name written out:
    "Kontynuuj przez Google", "Kontynuuj przez Facebook", "konto Facebook".
- **Names of other companies stay in their plain form too**: "konto Facebook", "kalendarz Outlook",
  "strona firmy Microsoft", "w Safari lub Chrome". Google's and Apple's calendars are "Kalendarz Google"
  and "Kalendarz Apple"; only the word "Kalendarz" takes an ending ("w Kalendarzu Apple").
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a
  colon: "akceptujesz te dokumenty: <first>{first}</first> i <second>{second}</second>." For a new version:
  "akceptujesz nową wersję tych dokumentów: …". The short names at the foot of a page are Polish.
- **The label of a tick box is written from the person's side, without a verb that addresses anyone:**
  "E-mail z przypomnieniem przed moimi rozmowami", "Mam co najmniej 18 lat."
- **A plural has four forms**: `{n, plural, one {# minuta} few {# minuty} many {# minut} other {# minuty}}`
  (1; 2 to 4; 5 and more; "other" is for a number with a comma and must be there).
- **A date that the device writes** (`<when></when>`) stands where a bare date fits: "pobranie nastąpi
  <when></when>", "Za twoją rozmowę (<when></when>)."
- **A status line takes the gender of the thing it is said of.** A contribution is "wpłata" (feminine):
  "Zapłacona.", "Zakończona.", "Zablokowana na twojej karcie…", "Wstrzymana, bo…". A tip is "napiwek"
  (masculine): "Zapłacony.", "Zablokowany na twojej karcie…", "Anulowany; nic nie pobrano." A membership is
  "członkostwo" (neuter): "Wstrzymane", "Zakończone". This is about the thing, never about the reader.
- "Your name" is "Imię i nazwisko", as on Instagram.
- Three dots for "busy" are one sign, with a noun for what is going on: "Zapisywanie…", "Logowanie…".
