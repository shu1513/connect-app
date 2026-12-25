# Romanian: how this app speaks

For whoever writes or checks the Romanian sentences in `src/words/ro/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Romanian.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"tu", never "dumneavoastră".** The app speaks to creators and their followers the way Instagram and
  TikTok do in Romanian: "Conectează-te", "Ai uitat parola?", "Continuă cu Facebook".
- Short, whole sentences. Where English says "please", Romanian says "Te rugăm să …" once
  ("Te rugăm să încerci din nou."); nowhere else.
- **No word that shows the reader's gender where it can be avoided.** "Contul tău a fost deconectat", not
  "Ai fost deconectat"; "Prima dată aici?", not "Ești nou aici?"; "Te-ai abonat", not "Abonat".
- Something in progress is said with "se": "Se salvează…", "Se trimite…", "Se deschide {app}…".
- No explaining text that English does not have.

## Words that are fixed

| English | Romanian | Why |
| --- | --- | --- |
| call | apel | "apel video"; never "întâlnire" or "conversație": it is a video call that rings |
| host | gazdă | the role's name, as Airbnb says it; "Devino gazdă", "pagina de gazdă", "Ca gazdă" for the heading "Hosting" |
| customer | client | |
| account | cont | |
| sign in | conectează-te / conectare | as Instagram; "pagina de conectare" |
| sign up | înregistrează-te / înregistrare | "Creează cont" on the button |
| sign out | deconectează-te | |
| email | e-mail | with the hyphen; "adresă de e-mail" for the address, "E-mail" alone on a short field label |
| link | link | "linkul" |
| password | parolă | |
| second step | al doilea pas | the code after the password |
| held (money, before it is taken) | blocat pe card | the banks' own word ("sumă blocată"); always with "pe card" or "sumă", so it is never read as a blocked person or a blocked card; never "plătit", never "rezervat", which is for a time |
| taken / charged (money) | a retrage ("se retrage", "nu s-a retras nimic") | not "încasat", which is the host's side |
| cancel | anulează | for a held payment, a request, a call and a membership alike |
| member / membership | membru / abonament de membru | "abonament" alone would lose the word "member" |
| project / contribution | proiect / contribuție | |
| tip (in a record) | bacșiș | |
| connect (a calendar) | conectează | "Conectează Google Calendar" |
| unlink | dezasociază | "Dezasociezi Google Calendar?"; not "deconectează", which is signing out |
| joined / connected (a Facebook account to this account) | asociat | so it is not mixed up with "conectare cu Facebook", which is signing in |
| switch on / off | activează / dezactivează | |
| block / unblock | blochează / deblochează | of a person |
| ID | act de identitate | "Confirmă-ți actul de identitate"; the check is "Verificarea identității" |
| payouts | încasări | |
| ratings | evaluări | |
| request | cerere | |
| book | rezervă | "rezervi un apel" |
| follow | urmărești | "Gazde pe care le urmărești" |
| reminder | memento | plural "mementouri" |
| time zone | fus orar | |
| one-on-one | unu la unu | |
| paused (an account, a membership) | în pauză | not "suspendat", which says more than English does |

The founder's English wording rules hold in Romanian too: before a call, money is "blocat pe card" and a
card is confirmed, never "plătit"; a customer is never told a request was declined; a call is never
"gratuit"; the fee is named by what it is for.

## How things are written

- **Real Romanian letters:** ă, â, î, ș, ț, with the comma below (never the cedilla forms ş, ţ).
- **Quotation marks are „ ”.** A button or link that a sentence names is quoted in them, with exactly the
  button's Romanian words: „Ai uitat parola?”, „Creează cont”. Where the English sentence has a blank for it
  ({button}, {switch}, {forgot}), the blank is kept and the app fills it in.
- **The app's name and people's names never get an ending or an article.** "contul tău pe {app}",
  "aplicația {app}", "site-ul {app}", "un apel cu {host}", "{amount} pentru {host}"; never "{app}-ului".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the documents
  are in English. They stand after a colon, so no ending is needed: "ești de acord cu aceste documente:
  {first} și {second}", and for a new version "cu noua versiune a acestor documente:". The short names at
  the foot of a page are Romanian ("Termeni", "Acordul pentru gazde").
- **A date the device writes** (`<when></when>`) stands after "pe" for a day to come ("se retrage pe 6 ian.")
  and after "din" for a call that has been ("apelul tău din 6 ian.").
- **The label of a tick box or switch speaks from the person's side, to the app**, as "Ține-mă minte" does:
  "Trimite-mi pe e-mail un memento înaintea apelurilor mele". The tick itself: "Am 18 ani sau mai mult."
- **A question that asks before doing something** uses the "tu" form of the verb: "Dezasociezi Outlook?".
- **A status word alone takes the gender of the thing it is said of.** A contribution ("contribuție") is
  feminine: "Plătită.", "Încheiată.". A tip ("bacșiș") and a membership ("abonament") take the plain form:
  "Plătit.", "Anulat;", "Încheiat". A held amount is "Sumă blocată pe cardul tău" for both.
- **A plural has three Romanian forms:** `{n, plural, one {# minut} few {# minute} other {# de minute}}`
  (1 minut; 2 to 19 minute, also 0 and 101 to 119; 20 de minute). A number in a plain blank cannot take
  "de": "cel puțin {n} caractere" is right only while the number is below 20 (it is 12 today). A later
  sentence with a free number needs the plural form.
- Hours with minutes are joined with "și": "1 oră și 30 de minute".
- "Google Calendar" and "Outlook" stay as they are; Apple's is "Calendarul Apple".
- Three dots for "busy" are one sign, as in English: "Se salvează…".
