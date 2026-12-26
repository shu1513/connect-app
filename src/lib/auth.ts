import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { haveIBeenPwned, twoFactor } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomUUID } from "node:crypto";
import * as z from "zod";
import { acceptGeneralAgreements } from "@/legal/accept";
import { ACCOUNT_WORDS, tidiedName } from "./account/account-words";
import { shownFrom } from "./app-door/shown";
import { APP_ORIGIN, VISITOR_ADDRESS, asFromTheApp, isSwitchedOffLoginPath, leadsToTheWebsite, outsideLoginProblem } from "./auth-rules";
import { sendEmailInBackground } from "./email";
import { FACEBOOK, facebookAddressTrusted, isFacebookSwitchOn, joinProblem, onlyFacebookOpens, withoutFacebookKeys } from "./facebook-sign-in";
import { signInStands, signInWaysOf, signsInWithFacebook, stopFacebook } from "./facebook-sign-in-store";
import { noteHostActiveQuietly } from "./profiles/last-active";
import { ownOrigins } from "./same-site";
import { APP_NAME } from "./home/app-name";
import { say } from "./home/say";
import { SIGN_IN_WORDS } from "./home/sign-in-words";
import { languageOfAccount, languageOfSignUp, learnLanguageQuietly } from "./language-kept";
import { resetEmail } from "./sign-in-emails";
import { words } from "@/words/areas";

const ONE_HOUR = 3600;
/**
 * An email address that no account has: a new one made up each time, which nobody can guess and
 * so nobody can sign up with beforehand (and ".invalid" can never receive mail). See the sign-in
 * of a closed account, below.
 */
const nobody = () => `${randomUUID()}@closed-account.invalid`;

/** Google sign-in is offered only when its keys are set in .env.local. */
export const googleSignInConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/**
 * "Continue with Facebook" is offered only when its keys are set in .env.local (plans/107-continue-with-facebook.md).
 * They are the keys of a Meta app of their own ("Connect sign in"), not of the one hosts connect Instagram with:
 * Meta does not let that one ask for an email address alone.
 */
export const facebookSignInConfigured = Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET);

/** While developing, also accept logins made through the temporary secure tunnel (and only that one). */
function developmentOrigins(): string[] {
  if (process.env.NODE_ENV === "production" || !process.env.PUBLIC_APP_URL) return [];
  try {
    return [new URL(process.env.PUBLIC_APP_URL).origin];
  } catch {
    return [];
  }
}

/**
 * The phone app's requests (plans/45-phone-apps/01-the-door.md). An app has no web address, so its
 * requests carry no "where from" of their own; the login tool's kit for phones sends the app's
 * name in a header of its own instead. When a request has no "where from" and names exactly our
 * app there, that name is taken as where it comes from, and the login tool then checks it against
 * what it trusts like any other. A browser's own "where from" is never replaced: a browser always
 * sends one with the requests that matter, and a page cannot change it.
 *
 * These few lines stand in for the server half of that kit (@better-auth/expo). The kit lists a
 * phone's libraries as things it needs, and it also adds an address and a way of handing a login
 * to an app link, for outside logins the app does not use. None of that belongs on the website.
 */
const phoneApp = {
  id: "connect-phone-app",
  async onRequest(request: Request) {
    // Any "where from" that is there at all is left alone, an empty one too.
    const fromTheApp = asFromTheApp(request);
    return fromTheApp ? { request: fromTheApp } : undefined;
  },
};

/**
 * Login setup.
 *
 * - Anyone can sign up, but a password account cannot log in until its email address is confirmed.
 * - Sign-up, password reset and "send again" answer the same way whether or not the address has an account.
 * - A Google login joins an existing account only when that account's email is already confirmed.
 *   Google is deliberately NOT a "trusted provider": that would skip this check.
 * - A Facebook login makes a new account without a confirmation email, and never joins an existing one
 *   by its address: only the person signed in to an account can switch Facebook on for it, and setting a
 *   password by "Forgot password?" switches it off again. While Facebook is an account's only way in,
 *   Google is not joined to it by its address either (plans/107-continue-with-facebook.md).
 */
export const auth = betterAuth({
  appName: APP_NAME,
  database: drizzleAdapter(db, {
    provider: "pg",
    transaction: true,
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
      twoFactor: schema.twoFactor,
    },
  }),
  // The phone app is trusted under its own name, beside the website's own addresses.
  trustedOrigins: [...developmentOrigins(), APP_ORIGIN],

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: ONE_HOUR,
    // A reset logs out every device, so whoever knew the old password is out.
    revokeSessionsOnPasswordReset: true,
    // In the language of the account it goes to, never of whoever asked: a stranger can ask for any address (plans/171).
    sendResetPassword: async ({ user, url }) => {
      const language = await languageOfAccount(user.id);
      // An account that signs in with Facebook is told that it needs no password, and what setting one does.
      // (The switch's name is the Account page's, which is not in other languages yet.)
      const email = resetEmail(words(language, "sign-in-emails"), { app: APP_NAME, url, facebook: await signsInWithFacebook(user.id), button: words(language, "sign-in").facebook, switchName: words(language, "facebook").off }, language);
      await sendEmailInBackground({ to: user.email, kind: "reset", ...email });
    },
    // A password set by "Forgot password?" switches Facebook off for the account. Whoever joined a Facebook
    // account to it before the address's owner took it over is out, like every device (above). The owner can
    // switch Facebook on again on the Account page.
    // The login tool has signed every device out before it calls this. A Facebook sign-in that was on its way
    // in that moment could still make a sign-in of its own, so they are all removed once more, AFTER the
    // Facebook row is gone: whatever comes later finds no row (see the sign-in's own look below).
    onPasswordReset: async ({ user }) => {
      await stopFacebook(user.id);
      await db.delete(schema.session).where(eq(schema.session.userId, user.id));
    },
    // Someone tried to sign up with an address that already has an account. The screen
    // says nothing; the owner of the address is told here.
    onExistingUserSignUp: async ({ user }) => {
      // In the language of the account, as above: whoever tried may be a stranger.
      const language = await languageOfAccount(user.id);
      const said = words(language, "sign-in-emails");
      await sendEmailInBackground({
        to: user.email,
        kind: "notice",
        subject: say(said.existsSubject, { app: APP_NAME }, language),
        text: say(said.existsText, { app: APP_NAME }, language),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    // Trying to log in before confirming sends the link again.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: ONE_HOUR,
    // In the language of the sign-up that caused it: the page the person was reading (plans/171).
    sendVerificationEmail: async ({ user, url }, request) => {
      const language = await languageOfSignUp(request?.headers, user.id);
      const said = words(language, "sign-in-emails");
      await sendEmailInBackground({
        to: user.email,
        kind: "confirm",
        subject: say(said.confirmSubject, { app: APP_NAME }, language),
        text: say(said.confirmText, { app: APP_NAME, url }, language),
      });
    },
  },

  socialProviders: {
    ...(googleSignInConfigured
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            // Only Google accounts whose email Google itself has confirmed.
            requireEmailVerification: true,
            // Only the normal "go to Google and come back" login. The other way (a token sent by the
            // browser) would skip the admin's second step.
            disableIdTokenSignIn: true,
          },
        }
      : {}),
    ...(facebookSignInConfigured
      ? {
          facebook: {
            clientId: process.env.FACEBOOK_CLIENT_ID!,
            clientSecret: process.env.FACEBOOK_CLIENT_SECRET!,
            // Only "go to Facebook and come back", as with Google.
            disableIdTokenSignIn: true,
            // Facebook's answer does not say whether the address is confirmed, and the login tool would then
            // take it as not confirmed. The founder's rule: Facebook's address is taken as the person's own,
            // with no confirmation email from us. Facebook's picture is not kept.
            mapProfileToUser: (profile: { email?: unknown; email_verified?: unknown }) => ({ emailVerified: facebookAddressTrusted(profile), image: undefined }),
          },
        }
      : {}),
  },

  user: {
    // Checked before an account is created or joined, and on every later Google or Facebook login.
    validateUserInfo: async ({ user, source }, ctx) => {
      const problem = outsideLoginProblem(user, source);
      if (problem) return problem;
      // Joining a sign-in to an account that exists. Facebook is joined only for the person signed in to that
      // account right now; and nothing is joined by its address to an account that only Facebook opens.
      if (source.method === "oauth" && source.action === "link-account") {
        const provider = source.oauth?.providerId;
        const ways = provider === FACEBOOK || typeof user.id !== "string" ? [] : await signInWaysOf(user.id);
        if (joinProblem(provider, ways, null, user.id) === undefined) return undefined;
        const signedIn = ctx ? await getSessionFromCtx(ctx) : null;
        return joinProblem(provider, ways, signedIn?.user.id ?? null, user.id);
      }
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: [],
      allowDifferentEmails: false,
    },
  },

  session: {
    // Logged in for 30 days from last use.
    expiresIn: 30 * 24 * ONE_HOUR,
    updateAge: 24 * ONE_HOUR,
  },

  // Which header carries a visitor's own internet address (the reasons stand at VISITOR_ADDRESS).
  advanced: { ipAddress: VISITOR_ADDRESS },

  // Slows down repeated attempts, per network address. Kept in the database so it
  // works with more than one server. (Emails are also limited per address and kind, in email.ts.)
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 300, max: 10 },
      "/sign-up/email": { window: ONE_HOUR, max: 10 },
      "/request-password-reset": { window: ONE_HOUR, max: 5 },
      "/send-verification-email": { window: ONE_HOUR, max: 5 },
      "/reset-password": { window: ONE_HOUR, max: 10 },
      "/change-password": { window: ONE_HOUR, max: 10 },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // The sign-up form carries the tick "I am 18 or older" and names the documents beside its button
        // (plans/112-sign-up-on-one-page.md): the acceptance is written the moment the account is made. Only for
        // an account the form itself made, never for one made by Google or Facebook. A form that sent no tick, or
        // documents that are no longer the ones in effect, writes nothing, and so does a failure here: the
        // welcome step then asks after the email address is confirmed, as it always did. Never a reason to fail
        // the sign-up.
        //
        // The writing is started here and not waited for: the answer to a sign-up says nothing about whether the
        // address is new, and it must not take longer for a new one because of this either.
        after: async (made, ctx) => {
          // The account learns its language from the request that made it, whichever way it was made: the form,
          // Google or Facebook (plans/171-the-app-in-your-language.md). Started and not waited for, like the
          // acceptance below and for the same reason.
          void learnLanguageQuietly(made.id, ctx?.headers ?? ctx?.request?.headers, { at: "made" });
          if (ctx?.path !== "/sign-up/email") return;
          const sent = (ctx.body ?? {}) as { adult?: unknown; agreements?: unknown; timeZone?: unknown };
          if (sent.adult !== true) return;
          void acceptGeneralAgreements({ userId: made.id, adult: true, shown: shownFrom(sent.agreements), timeZone: typeof sent.timeZone === "string" ? sent.timeZone : "", atSignUp: true }).catch((error) =>
            console.error("sign-up: the acceptance on the form was not written", error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "unknown error"),
          );
        },
      },
    },
    // Facebook's keys are never kept: Connect asks Facebook one question at sign-in and nothing afterwards.
    account: {
      create: {
        before: async (row) => ({ data: withoutFacebookKeys(row) }),
        // The rule for joining Facebook (validateUserInfo, below) is looked at once more after the row is
        // written: a join that began while the person was signed in and landed after a password reset signed
        // them out is taken back. An account that has no other way in was just made with Facebook, and stays.
        after: async (row, ctx) => {
          if (row.providerId !== FACEBOOK || onlyFacebookOpens(await signInWaysOf(row.userId))) return;
          // The login tool remembers the sign-in it read earlier in this request, so the database is asked anew.
          const signedIn = ctx ? await getSessionFromCtx(ctx).catch(() => null) : null;
          const stands = signedIn?.user.id === row.userId && (await signInStands(signedIn.session.id, row.userId));
          if (!stands) await db.delete(schema.account).where(eq(schema.account.id, row.id));
        },
      },
      update: { before: async (row) => ({ data: withoutFacebookKeys(row) }) },
    },
    session: {
      create: {
        // A closed account cannot log in, by any method. An admin cannot log in with Google:
        // Google would skip the second step, so admins use their password and their code.
        before: async (session, ctx) => {
          const [owner] = await db
            .select({ closedAt: schema.user.closedAt })
            .from(schema.user)
            .where(eq(schema.user.id, session.userId));
          if (owner?.closedAt) return false;
          if (ctx?.path?.startsWith("/callback")) {
            const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.userId, session.userId));
            if (admin) return false;
          }
        },
        // A new sign-in is a sign of life (plans/79-silent-host-is-sent-her-earnings.md): written down for a person who hosts.
        after: async (session, ctx) => {
          // A sign-in that came back from Facebook is looked at once more after it is written: if Facebook was
          // switched off for the account in that moment (a password reset), the sign-in is removed again.
          if (ctx?.path?.startsWith("/callback") && ctx.params?.id === FACEBOOK && !(await signsInWithFacebook(session.userId))) {
            await db.delete(schema.session).where(eq(schema.session.id, session.id));
            return;
          }
          await noteHostActiveQuietly(session.userId);
          // The account's language follows the phone or browser that signs in, unless its owner chose one (plans/171).
          // Started and not waited for. A sign-in made by a password alone is not a sign-in yet for an account with
          // a second step: the login tool takes it away again and asks for the code. Such an account learns nothing
          // from it (the writing itself looks at the account), so knowing a password changes nothing about it.
          // Only the login tool's own "/sign-in/…" addresses work that way; a sign-in that came back from Google or
          // Facebook, from an emailed link, or from the code itself is finished.
          void learnLanguageQuietly(session.userId, ctx?.headers ?? ctx?.request?.headers, { at: "signed in", secondStepOpen: ctx?.path?.startsWith("/sign-in/") ?? true });
        },
      },
      update: {
        // So is a sign-in that is used again: the login tool moves its end forward at most once a day, and
        // tells us here. On a phone that happens when the app is opened.
        after: async (session, ctx) => {
          if (session?.userId) await noteHostActiveQuietly(session.userId);
          // And the account's language follows the phone or browser once more, at this write the login tool makes anyway.
          if (session?.userId) void learnLanguageQuietly(session.userId, ctx?.headers ?? ctx?.request?.headers, { at: "still here" });
        },
      },
    },
  },

  hooks: {
    // Changing the password always logs out every other device, whatever the browser sends.
    before: createAuthMiddleware(async (ctx) => {
      // Parts of the login tool this app does not use are switched off.
      // One of them is open for one thing: the Account page's "Also sign in with Facebook".
      if (isSwitchedOffLoginPath(ctx.path) && !isFacebookSwitchOn(ctx.path, ctx.body, facebookSignInConfigured)) throw new APIError("NOT_FOUND");
      // Wherever the login tool is asked to send someone on to, it must be the website: when an email
      // is asked for, and again when its link is opened. (See leadsToTheWebsite: trusting the phone
      // app's name must not let a confirmation or reset link lead into an app.)
      // (One that is left out, or empty, is the login tool's own default: the website's front page.)
      const destinations = [ctx.body?.callbackURL, ctx.body?.redirectTo, ctx.body?.errorCallbackURL, ctx.body?.newUserCallbackURL, ctx.query?.callbackURL];
      const own = ownOrigins();
      if (destinations.some((destination) => destination !== undefined && destination !== null && destination !== "" && !leadsToTheWebsite(destination, own))) {
        throw new APIError("FORBIDDEN", { message: "Invalid callbackURL" });
      }
      // The name given at sign-up is held to the rule a later change of name has (`saveDetails`): the form's own
      // limits are only the browser's. Here, before the login tool looks the address up, and the tidied name is
      // handed on: so an address that has an account and one that has none still get the same answer.
      if (ctx.path === "/sign-up/email") {
        const name = typeof ctx.body?.name === "string" ? tidiedName(ctx.body.name) : null;
        if (!name) throw new APIError("BAD_REQUEST", { message: ACCOUNT_WORDS.nameWrong, code: "NAME_NOT_VALID" });
        return { context: { ...ctx, body: { ...ctx.body, name } } };
      }
      // A closed account must not be told apart from a wrong password, by anything in the answer.
      // Left to itself the login tool checks the password first and only then fails to make the
      // login, with an answer of its own ("failed to create session"), and for an account that
      // never confirmed its email it would even send the confirmation again. So a sign-in for a
      // closed account is handed on as a sign-in for an address nobody has: the login tool then
      // gives its ordinary "invalid email or password", after the same work as for any stranger.
      // Only for something the login tool itself takes for an email address, judged by its own rule.
      // Anything else is left to it, and it turns that away as "not an email address" for everyone
      // alike. (Looked up here, an address it would refuse could still find a closed account: one
      // with an unusual letter that becomes a plain one in lower case, or one an outside login
      // once supplied in a form the login tool does not accept. It would then answer differently
      // from an open one.)
      if (ctx.path === "/sign-in/email" && typeof ctx.body?.email === "string" && z.email().safeParse(ctx.body.email).success) {
        const [account] = await db.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.email, ctx.body.email.toLowerCase()));
        if (account?.closedAt) return { context: { ...ctx, body: { ...ctx.body, email: nobody() } } };
      }
      if (ctx.path === "/change-password") {
        return { context: { ...ctx, body: { ...ctx.body, revokeOtherSessions: true } } };
      }
    }),
  },

  // Refuses passwords that appear in the public list of leaked passwords.
  plugins: [
    haveIBeenPwned({
      // The forms say this in the reader's language by the code that comes with it ("PASSWORD_COMPROMISED": the area
      // "sign-in"); the text sent along is that sentence in English, for a caller that shows it as it comes.
      customPasswordCompromisedMessage: SIGN_IN_WORDS.passwordLeaked,
    }),
    // The second login step: a 6-digit code from an authenticator app. "Trust this device" is off,
    // so the code is asked for at every login.
    twoFactor({ issuer: APP_NAME, trustDeviceMaxAge: 0 }),
    phoneApp,
  ],

  // Problems during Google sign-in come back to the login page, which explains them.
  onAPIError: { errorURL: "/login" },
});
