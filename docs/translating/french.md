# French: how this app speaks

For whoever writes or checks the French sentences in `src/words/fr/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to French.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

French as written in France, chosen so that it also reads well in Belgium, Switzerland and Canada.

## The voice

- **"tu", never "vous".** TikTok, Discord and BeReal say "tu" in French; Instagram says "vous". The app
  speaks to creators and their followers, so it takes the younger of the two voices, as German takes "du".
  "vous" appears only where two people are meant ("Vous pouvez de nouveau avoir des appels ensemble").
- **A button is an infinitive** ("Se connecter", "Créer un compte", "Enregistrer"); a heading or a sentence
  that asks for something is an imperative with "tu" ("Crée ton compte", "Vérifie tes e-mails").
- **No "s'il te plaît".** Where English says "Please try again", French says "Réessaie." The "tu" imperative
  is already friendly. Where a person is asked by name to read documents, it is "merci de …".
- **No word that shows the reader's gender, where a natural sentence avoids it:** "Ta session a été fermée",
  not "Tu as été déconnecté(e)"; "Pas encore de compte ?", not "Nouveau ici ?"; "Invitation reçue", not
  "Invité(e)". Role names stay in the plain form: "hôte" (the same for a man and a woman), "client", "membre".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | French | Why |
| --- | --- | --- |
| call | appel ("appel vidéo") | it rings like a phone call; never "réunion", "conversation", "rendez-vous" |
| host | hôte | the role's name, as Airbnb says it; "Devenir hôte", "page d'hôte", "Espace hôte" for "Hosting" |
| customer | client | |
| account | compte | "ton compte {app}", "la page de ton compte" |
| sign in / sign up | se connecter / s'inscrire | "Créer un compte" on the button; the page is "Connexion" |
| sign out | se déconnecter | |
| email (the address) | adresse e-mail | "E-mail" alone on a short field label; "un e-mail" is a message. Not "courriel", "mail" or "email" |
| link | lien | |
| password | mot de passe | the link is "Mot de passe oublié ?" |
| second step | deuxième étape | the code after the password; "application d'authentification", "codes de secours" |
| held (money, before it is taken) | retenu ("Montant retenu sur ta carte") | never "payé"; not "réservé", which is for a time; not "bloqué", which is for a blocked person and sounds like a blocked card |
| taken, charged (money) | débité | not "prélevé", which is a debit from a bank account |
| cancel | annuler | for a held payment, a request, a call and a membership alike |
| book (a call) | réserver | |
| member / membership | membre / adhésion | not "abonnement": on Instagram "abonnements" are the accounts a person follows |
| follow | suivre | "Hôtes que tu suis" |
| project / contribution | projet / contribution | |
| tip (in a record) | pourboire | |
| connect (a calendar, an account) | associer | "Associer Google Agenda"; never "connecter", which is signing in |
| unlink | dissocier | "Dissocier Google Agenda ?" |
| block / unblock | bloquer / débloquer | |
| ID | identité | "Ton identité", "Confirmer ton identité", "Vérification d'identité"; "pièce d'identité" only for the document itself |
| payouts | versements | |
| rating | évaluation | not "note": a note is what a host writes about a person |
| one-on-one | en tête-à-tête | |
| paused | en pause | the same for a man, a woman, an account and a membership |
| terms | conditions | "Contrat d'hôte" for the short name "Host agreement" |
| app | application | |
| phone | téléphone | |
| save | enregistrer | |
| change | modifier | |

The founder's English wording rules hold in French too, and are written here as each part of the app
is moved: before a call, money is "retenu" and a card is "confirmée", never "payé"; a customer is never told
a request was "refusée"; a call is never "gratuit"; the fee is named by what it is for.

## How things are written

- **Spaces before signs.** A no-break space (U+00A0) stands inside « » and before : ; ? !, and nowhere
  else: `«\u00a0{button}\u00a0»`, `E-mail\u00a0:`, `Mot de passe oublié\u00a0?`. It is written `\u00a0` in a
  round file, so nobody has to guess which space it is. No space before "…", which is one sign: "Envoi…".
- **The apostrophe is the curved one** (’, U+2019): "l’application", "d’hôte". Never the straight one.
- **A button or link that a sentence names is quoted in « », with exactly the button's French words:**
  « Mot de passe oublié ? », « Créer un compte ». Where the English sentence has a blank for it
  ({button}, {switch}, {forgot}), the blank is kept and the app fills it in.
- **Nothing that changes its form stands before a blank with a name in it.** "de", "que", "le", "la" would
  need to become "d'", "qu'", "l'" before a vowel ("d'Alice"). So a name follows "par", "pour", "avec",
  "à" or a comma: "{project}, par {host}", "un appel avec {host}", "Bienvenue, {name}." The app's name
  follows its noun with no joining word: "ton compte {app}", "l'application {app}".
- **A date blank (`<when></when>`) follows "le" or "du":** "débité le <when></when>", "ton appel du <when></when>".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the
  documents themselves are in English. They stand after a colon, so no article has to fit them:
  "tu acceptes ces documents : …"; for a new version, "la nouvelle version de ces documents : …".
  The short names at the foot of a page are French.
- **The label of a tick box is written from the person's side, as an infinitive:**
  "Recevoir un rappel par e-mail avant mes appels", not "Envoyez-moi …".
- **A state agrees with the thing it is said of.** A contribution is feminine ("Payée.", "Terminée.",
  "Retenue sur ta carte ; débitée le …"), and so is a membership ("Terminée"); a tip is masculine ("Payé.",
  "Annulé.", "Retenu sur ta carte ; débité le …"). Each has its own sentences in `account-web`.
- **Plurals have three forms in French**, and the tool asks for all three:
  `{n, plural, one {# minute} many {# minutes} other {# minutes}}`. "one" is 0 and 1 ("0 minute"); "many" is
  for millions and is written like "other".
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook" stay as they are. Google's
  calendar is "Google Agenda"; Apple's is "Calendrier Apple" ("le Calendrier d'Apple" in a sentence).
- An amount is put in as the app writes it ("$50.00"); the sentence does not move the sign.
