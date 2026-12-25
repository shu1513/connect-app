/**
 * The two emails to a follower, as sentences (plans/31; plans/171-the-app-in-your-language/05-emails-and-notices.md,
 * piece 5k): "Anna is available now" and "Anna wrote in her diary". The area "follow-email"; another language's are
 * in `src/words/<language>/follow-email.json`.
 *
 * Each email is written in the FOLLOWER's language (./emails.ts). Its greeting and its last four lines (the postal
 * address, why they get it, the two ways to stop) are the frame's (src/lib/email-frame-words.ts): they are not
 * written a second time here.
 *
 * Both emails are switched off while there is no postal address, and stay so (./rules.ts, `followEmailsOn`).
 *
 * Only the server's emails read this area. The second email names a project's diary, so the area is never carried
 * by the phone apps, and no file of their door asks for it.
 *
 * A plain file with nothing of the server in it.
 */
export const FOLLOW_EMAIL = {
  /** "Anna is available now". */
  online: {
    /** The subject. {host}: the host's name; {app}: the site's name. */
    subject: "{host} is available now on {app}",
    /** {switch}: the name of the host's switch, as her own screens say it ("Available now"; the area "host-card"). */
    switched: '{host} has switched "{switch}" on and can take a call right away.',
    /** {url}: the host's page. */
    callNow: "Call now: {url}",
    /** {when}: the moment the email was written, in the follower's time zone ("Tuesday, December 1 at 2:15 AM EST"). */
    wasSo: "This was so at {when}. Their page always shows whether they are still available.",
  },
  /** "Anna wrote in her diary". Only the host's name: nothing a host wrote ever goes into an inbox under the app's name. */
  post: {
    /** The subject. */
    subject: "{host} wrote in their diary",
    wrote: "{host} has written a new post in the diary of their project.",
    /** {url}: the project's page. */
    readIt: "Read it: {url}",
  },
} as const;

export type FollowEmailWords = typeof FOLLOW_EMAIL;
