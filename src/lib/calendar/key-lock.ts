/**
 * Locking the lasting key of a connected calendar
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md, rule 7): what Google gives us to write
 * later is kept in a form that cannot be read without a secret that is not in the database. Whoever gets hold of
 * the database alone holds no key to anybody's calendar.
 *
 * A plain file: text in, text out, with `node:crypto` and no package. The secret is one setting,
 * `CALENDAR_KEY_SECRET`, read by the website and the helper. Lost, every connection must be made again; nothing
 * else is harmed.
 *
 * A locked key is three parts in one text, with full stops between them: the random start value (made fresh for
 * each key), the mark that shows the text was not changed, and the locked key itself.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** The shortest secret that is taken. `openssl rand -base64 32` makes one of 44 characters. */
const SECRET_MIN = 32;

/** The secret that locks the keys, or null while it is not set (or too short to be one): then no calendar is connected and none is written. */
export function calendarKeySecret(): string | null {
  const secret = process.env.CALENDAR_KEY_SECRET?.trim() ?? "";
  return secret.length >= SECRET_MIN ? secret : null;
}

/** The 32 bytes the lock itself is made with: the fingerprint of the secret, whatever its length. */
const lockOf = (secret: string): Buffer => createHash("sha256").update(`calendar-key:${secret}`).digest();

export function lockKey(key: string, secret: string): string {
  const start = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", lockOf(secret), start);
  const locked = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return [start, cipher.getAuthTag(), locked].map((part) => part.toString("base64url")).join(".");
}

/** The key again, or null when the text was not locked with this secret, or was changed. Never throws. */
export function unlockKey(locked: string, secret: string): string | null {
  const parts = locked.split(".");
  if (parts.length !== 3) return null;
  const [start, mark, body] = parts.map((part) => Buffer.from(part, "base64url"));
  if (start.length !== 12 || mark.length !== 16) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", lockOf(secret), start);
    decipher.setAuthTag(mark);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
