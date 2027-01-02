import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNT_WORDS } from "./account-words";

/** A file's code, without its comment lines. */
const code = (file: string) =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
    .join("\n");

/**
 * One display name for every person, and the name they signed up with kept beside it
 * (plans/204-one-display-name.md). What a database step really writes is tried by the check scripts
 * (scripts/app-account-check.ts, scripts/app-hosting-check.ts); these hold the places in the code.
 */
describe("one display name", () => {
  it('"My account" calls the field "Display name", the word step 2 of hosting uses', () => {
    expect(ACCOUNT_WORDS.name).toBe("Display name");
  });

  it("a display name is written in one place, which keeps the name they signed up with the first time it changes", () => {
    const own = code("src/lib/account/display-name.ts");
    expect(own).toContain("signupName: sql`coalesce(${schema.user.signupName}, ${schema.user.name})`");
    expect(own).toContain("ne(schema.user.name, name)");
    // Nobody else writes an account's name, except the removal of a deleted account.
    for (const file of ["src/lib/account/account-steps.ts", "src/lib/profiles/profiles.ts"]) expect(code(file)).not.toMatch(/update\(schema\.user\)\s*\.set\(\{\s*name\b/);
  });

  it("step 2 and the Account page write the account's name and the host profile's in the same step", () => {
    const profiles = code("src/lib/profiles/profiles.ts");
    expect(profiles).toContain("await setDisplayNameIn(tx, userId, details.displayName, now);");
    expect(profiles).toContain("if (named) await setDisplayNameIn(tx, userId, named.displayName, now);");
    // A form that asks no name never looks at the one she has (an older name with an "@" must not stop her save).
    expect(profiles).toContain("const details = { ...(named ?? checkedDetailsNoName(input, topPriceOf(profile, currency), currency)),");
    const steps = code("src/lib/account/account-steps.ts");
    expect(steps).toContain("await setDisplayNameIn(tx, userId, name, now);");
    expect(steps).toContain("if (profile) await tx.update(schema.hostProfiles).set({ displayName: name, updatedAt: now })");
    expect(steps).toContain("name = checkedHostName(tidied);");
  });

  it('"My host profile" has no name field and changes no name, on the website and in the apps', () => {
    expect(code("src/app/host/page.tsx")).not.toContain('name="displayName"');
    expect(code("src/app/host/actions.ts")).not.toContain('formData.get("displayName")');
    expect(code("src/app/api/app/hosting/[step]/route.ts")).toContain("await updateHostProfile(me.id, { ...details, displayName: undefined, pricePer15Cents });");
    expect(code("mobile/src/app/hosting/profile.tsx")).toContain("{applying ? <Field label={own.nameApply}");
    // Step 2 keeps the field, for someone new and for a host who comes back to it.
    expect(code("src/app/start/profile-screens.tsx")).toContain('name="displayName"');
    expect(code("src/app/start/actions.ts")).toContain('displayName: typed(formData.get("displayName"))');
  });

  it("records outside the app take the name they signed up with", () => {
    expect(code("src/lib/payments/hold.ts")).toContain("{ name: await signupNameById(user.id, user.name), email: user.email, metadata: { userId: user.id } }");
    expect(code("src/lib/payments/hosts.ts").match(/payoutAccountRequest\(\{ \.\.\.user, name: await signupNameById\(user\.id, user\.name\) \}/g)).toHaveLength(2);
    expect(code("src/app/host/statement/page.tsx")).toContain("{await signupNameById(user.id, user.name)}");
    expect(code("src/lib/disputes/evidence.ts")).toContain("{ name: signupNameOf(customer), email: customer.email, since: customer.since }");
  });

  it("the name they signed up with is removed with the account's name, and is never sent to the apps", () => {
    expect(code("src/lib/profiles/wiping.ts")).toContain("set({ name: DELETED_NAME, signupName: null,");
    for (const file of ["src/lib/app-door/account.ts", "src/lib/app-door/start.ts", "src/lib/app-door/hosting.ts"]) expect(code(file)).not.toContain("signupName");
  });
});
