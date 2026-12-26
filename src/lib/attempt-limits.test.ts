import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The login tool reads once, while it loads, whether it runs on the real site, and anywhere else it lets the local
// address stand in for a visitor it cannot place. These tests are about the real site, so they say so before it loads.
vi.hoisted(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TEST", undefined);
});

import { isProduction, isTest } from "@better-auth/core/env";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { VISITOR_ADDRESS } from "./auth-rules";

const SITE = "https://connect.example";
const TRIES = 3;

/** The login tool itself, with the real setting for reading an address, and a small limit so a test is short. */
const login = betterAuth({
  baseURL: SITE,
  secret: randomBytes(32).toString("hex"),
  database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
  emailAndPassword: { enabled: true },
  advanced: { ipAddress: VISITOR_ADDRESS },
  rateLimit: { enabled: true, storage: "memory", window: 60, max: 100, customRules: { "/sign-in/email": { window: 300, max: TRIES } } },
  logger: { disabled: true },
});

/** How the login tool answers a try it looked at (wrong email or password), and one try too many. */
const LOOKED_AT = 401;
const TOO_MANY = 429;

/** One sign-in try with a wrong password, with the headers given. Whether it was turned away as one try too many. */
async function turnedAway(headers: Record<string, string>): Promise<boolean> {
  const answer = await login.handler(
    new Request(`${SITE}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: SITE, ...headers },
      body: JSON.stringify({ email: "nobody@connect.example", password: "not the password" }),
    }),
  );
  // Anything else (an error of the login tool's own, say) is neither, and fails the test here.
  expect([LOOKED_AT, TOO_MANY]).toContain(answer.status);
  return answer.status === TOO_MANY;
}

/** Uses up every try the headers' visitor has. True when none of them was turned away. */
async function useUp(headers: Record<string, string>): Promise<boolean> {
  for (let n = 0; n < TRIES; n++) if (await turnedAway(headers)) return false;
  return true;
}

/** The way Cloudflare hands on a visitor's own address. */
const visitor = (address: string) => ({ "cf-connecting-ip": address });

describe("the limit on sign-in tries, on the real site", () => {
  it("runs as the real site, and the login setup uses the setting tested here", () => {
    expect(isProduction).toBe(true);
    expect(isTest()).toBe(false);
    // A line of its own in the setup, not one inside a comment.
    expect(readFileSync(new URL("./auth.ts", import.meta.url), "utf8")).toMatch(/^  advanced: \{ ipAddress: VISITOR_ADDRESS \},$/m);
  });

  it("two visitors get separate counts", async () => {
    expect(await useUp(visitor("203.0.113.1"))).toBe(true);
    expect(await turnedAway(visitor("203.0.113.1"))).toBe(true);
    // Someone else is not turned away because of the first visitor.
    expect(await turnedAway(visitor("203.0.113.2"))).toBe(false);
    expect(await turnedAway(visitor("203.0.113.1"))).toBe(true);
  });

  it("a made-up header does not give a fresh count", async () => {
    const mine = visitor("203.0.113.3");
    expect(await useUp(mine)).toBe(true);
    // The headers a visitor can write, each with a new address. (The one they cannot write is refused by Cloudflare.)
    expect(await turnedAway({ ...mine, "x-forwarded-for": "198.51.100.10" })).toBe(true);
    expect(await turnedAway({ ...mine, "x-forwarded-for": "198.51.100.11, 198.51.100.12" })).toBe(true);
    expect(await turnedAway({ ...mine, "x-real-ip": "198.51.100.13" })).toBe(true);
    expect(await turnedAway({ ...mine, "true-client-ip": "198.51.100.14" })).toBe(true);
    expect(await turnedAway({ ...mine, forwarded: "for=198.51.100.15" })).toBe(true);
  });

  it("a request with no usable address is still limited, together with every other such request", async () => {
    expect(await turnedAway({})).toBe(false);
    expect(await turnedAway({ "x-forwarded-for": "198.51.100.20" })).toBe(false);
    expect(await turnedAway({ "cf-connecting-ip": "not an address" })).toBe(false);
    // The tries are used up, whatever the next request says about itself.
    expect(await turnedAway({})).toBe(true);
    expect(await turnedAway({ "x-forwarded-for": "198.51.100.21" })).toBe(true);
    expect(await turnedAway({ "cf-connecting-ip": "203.0.113.4, 203.0.113.5" })).toBe(true);
    // A visitor with an address of their own is not caught in it.
    expect(await turnedAway(visitor("203.0.113.6"))).toBe(false);
  });
});
