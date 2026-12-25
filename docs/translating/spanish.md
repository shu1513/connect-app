# Spanish: how this app speaks

The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.
For whoever writes or checks the Spanish sentences in `src/words/es/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Spanish.

## The voice

- **One Spanish for everybody** (Mexico, Argentina, Colombia, Spain, the United States): neutral
  international Spanish, with no word that belongs to one country only. "teléfono" (not "móvil", not
  "celular"), "app", "sitio web", "enlace", "escribe" (not "introduce" or "ingresa"), "presiona" (not "pulsa").
- **"tú", never "usted", never "vosotros".** The app speaks the way Instagram and TikTok do. Where English
  speaks to two people at once, the sentence is turned so it speaks to one ("con ella", "con esta persona"),
  because "ustedes" and "vosotros" each sound wrong somewhere.
- **Something that just happened is in the simple past**, as most Spanish speakers say it: "Te enviamos un
  enlace", "Tu contraseña se cambió", "¿Olvidaste tu contraseña?" (not "hemos enviado", "has olvidado").
- **No "por favor" in a notice**: "Inténtalo de nuevo." is how Spanish apps say "Please try again."
  It is kept only where the app asks a person by name ("{name}, por favor lee …").
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Spanish | Why |
| --- | --- | --- |
| call | llamada | "videollamada" where English says "video call"; never "reunión" or "conversación" |
| host | anfitrión | the role's name, as on Airbnb; "Como anfitrión" for "Hosting", "Hazte anfitrión" |
| customer | cliente | |
| account | cuenta | |
| sign in / sign up | iniciar sesión / registrarse | "Crear cuenta" on the button; "inicio de sesión" as a noun |
| sign out | cerrar sesión | |
| email (the address) | correo electrónico | "dirección" alone where English says "address"; "dirección de correo electrónico" inside an email, where "correo" could be the message |
| email (the message) | correo | "Te enviamos un correo" |
| link | enlace | |
| password | contraseña | |
| second step | segundo paso | the code after the password; "códigos de respaldo" for backup codes |
| held (money, before it is taken) | retenido | the bank's word for a pending charge; never "pagado", never "reservado" (that is for a time) |
| taken (money) | cobrado, "se cobra el …" | "no se cobra nada" for "nothing is charged" |
| paid back | devolución | "con una devolución de {amount}" |
| cancel | cancelar | for a held payment and for a membership alike |
| book | reservar | a call or a time only, never money |
| member / membership | miembro / membresía | |
| project / contribution | proyecto / contribución | |
| tip (in a record) | propina | |
| connect / unlink | conectar / desvincular | "¿Desvincular Google Calendar?"; "vinculada" for "joined" |
| switch on / off | activar / desactivar | |
| block / unblock | bloquear / desbloquear | |
| report | reportar | "denunciar" sounds like the police in Latin America |
| ID | identificación | "Confirmar tu identificación"; the foot's "Identity check" is "Verificación de identidad" |
| payouts | cobros | what a host receives (Airbnb's word); the same verb as "se cobra" on a customer's card, seen from the other side |
| rating | calificación | |
| paused | en pausa | "Tu cuenta está en pausa" |
| one-on-one | uno a uno | |
| terms | condiciones | as Instagram says; "Condiciones de pago", "Normas", "Acuerdo de anfitrión" at the foot |
| request | solicitud | |
| delete / remove | eliminar | |
| time zone | zona horaria | |

The founder's English wording rules hold in Spanish too: before a call, money is "retenido" and never
"pagado"; a call is never "gratis"; a customer is never told a request was "rechazada"; the fee is named by
what it is for.

## How things are written

- **Questions and exclamations open with ¿ and ¡.** "¿Olvidaste tu contraseña?", "¿No te llegó?".
- **Quotation marks are “ ”** (the curved English ones, which every Spanish-speaking country uses on
  screens), around a button or link that a sentence names: “Crear cuenta”. Where the English sentence has a
  blank for it ({button}, {switch}, {forgot}), the blank is kept and the app fills it in.
- **A sentence that names "Forgot password" quotes the link's own Spanish words, with its marks:**
  “¿Olvidaste tu contraseña?”.
- **The app's name and a person's name stand in their plain form**, after a preposition or at the start:
  "tu cuenta de {app}", "la app de {app}", "una llamada con {host}", "{amount} para {host}". Spanish has no
  case endings, so nothing is ever glued to a blank.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), so they
  come after a colon, with no article: "aceptas estos documentos: <first>{first}</first> y …". A new
  version is "la versión actualizada de estos documentos". The short names at the foot of a page are Spanish.
- **A button is an infinitive** ("Guardar", "Iniciar sesión", "Desvincular"); an invitation to the reader
  and an instruction inside a sentence are the "tú" imperative ("Hazte anfitrión", "Regístrate para reservar
  esta llamada", "Inténtalo de nuevo").
- **The label of a tick box is written from the person's side, as an infinitive:** "Recibir un
  recordatorio por correo antes de mis llamadas", not "Envíame …".
- **Gender.** The role's name is the general masculine ("anfitrión", "Un anfitrión"). A sentence about the
  reader avoids a gendered ending: "Te damos la bienvenida" (not "Bienvenido"), "Invitación recibida" (not
  "Invitado"), "En pausa". The one-word states on the account page agree with the noun they are said of, and each
  list has its own sentences: a membership ("membresía"), a contribution ("contribución": `paid`, `held` …)
  and a tip ("propina": `tipPaid`, `tipHeld` …). All three are feminine, so the lines read alike:
  "Pagada.", "Terminada.", "Retenida en tu tarjeta".
- "press" is "presiona" where a sentence is shown on the website and the phone alike, and "toca" where it
  is only ever on a phone screen.
- "Google Calendar" and "Outlook" stay as they are; Apple's calendar is "el Calendario de Apple" (Apple
  names its app "Calendario"). "el App Store", "Google Play", "Safari", "Chrome" stay as they are.
- "within one hour" is "en la próxima hora" ("dentro de una hora" means "an hour from now" to many readers).
- A length of time with hours and minutes takes "y": "1 hora y 30 minutos".
- A plural has the two Spanish forms: `{n, plural, one {# minuto} other {# minutos}}`. (Spanish also has
  a form "many", for whole millions; it is not written.)
- Three dots for "busy" are one sign, as in English: "Guardando…".
