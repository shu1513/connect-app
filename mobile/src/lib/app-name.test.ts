import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_NAME } from "../../../src/lib/home/app-name";

/**
 * The app's name is written in one place (src/lib/home/app-name.ts). The phone apps' settings file
 * (app.json) cannot read that file, so it carries the name itself: under the app's icon, and in the
 * sentences a phone shows when it asks for the camera and the microphone. This keeps the two one.
 */
describe("the app's name in the phone apps' settings file", () => {
  const settings = JSON.parse(readFileSync(join(__dirname, "../../app.json"), "utf8")) as { expo: { name: string; plugins: unknown[] } };

  it("is the name every screen uses", () => {
    expect(settings.expo.name).toBe(APP_NAME);
  });

  it("stands at the start of every sentence that asks for the camera or the microphone", () => {
    const asked = settings.expo.plugins
      .flatMap((plugin) => (Array.isArray(plugin) && plugin[1] !== null && typeof plugin[1] === "object" ? Object.entries(plugin[1] as Record<string, unknown>) : []))
      .filter(([key, value]) => /Permission$/.test(key) && typeof value === "string")
      .map(([, value]) => value as string);
    expect(asked).toHaveLength(4);
    for (const sentence of asked) expect(sentence.startsWith(`${APP_NAME} uses the `)).toBe(true);
  });
});
