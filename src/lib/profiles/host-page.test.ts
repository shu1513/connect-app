import { afterEach, describe, expect, it, vi } from "vitest";

// Only the plain rule for the address is tried here: nothing reads a database. The tables' descriptions are the real
// ones, because the files this one builds on name their columns as they load.
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));

import { hostPageAddress } from "./host-page";

afterEach(() => vi.unstubAllEnvs());

describe("the full address of a host's page (plans/70, choice N2)", () => {
  it("is the site's public address, also when the sign-in address is another site", () => {
    vi.stubEnv("PUBLIC_APP_URL", "https://connect.example/");
    vi.stubEnv("BETTER_AUTH_URL", "https://signin.example");
    expect(hostPageAddress("mia_cooks")).toBe("https://connect.example/h/mia_cooks");
  });

  it("is the sign-in address only when no public address is set", () => {
    vi.stubEnv("PUBLIC_APP_URL", "");
    vi.stubEnv("BETTER_AUTH_URL", "https://signin.example/");
    expect(hostPageAddress("mia_cooks")).toBe("https://signin.example/h/mia_cooks");
  });
});
