/**
 * What a person agrees to before their first photo is checked (the area "photo-terms",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3f, rule 3 of that part): who looks at the picture,
 * and why, with the companies as the privacy page names them. A person says yes to it by pressing "I agree", so it
 * has an area of its own: a round of translating can leave it out until a lawyer has read it.
 *
 * Only the phone apps ask it, once for a person on a phone, before the first picture is sent or taken from an
 * account; the server sends the words with the photo part. What is kept of the yes is one mark on that phone
 * (mobile/src/lib/hosting-rules.ts, `consentKey`); the server records nothing with it, and no version of this
 * sentence. The website's photo part asks nothing: what is done with a picture is on the privacy page.
 *
 * The companies' names are theirs, and no language changes them. The other answer, "Not now", is the apps' own
 * word (the area "app").
 *
 * Only the server says these. Sentences only; imports nothing.
 */
export const PHOTO_TERMS = {
  title: "Before my photo is checked",
  consent:
    "Before anyone sees your photo, our copy of it is checked automatically, to keep out pictures that break the rules. For that check our copy is sent, without your name or anything else about you, to these companies: OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. Do you agree to that?",
  agree: "I agree",
} as const;
