import { router } from "expo-router";
import type { AppIdNeeded } from "../../../src/lib/app-door/types";
import { Button, Words } from "@/ui/pieces";

/**
 * For a host who has not passed the identity check yet (plans/82-id-check-before-the-first-call.md, part 2): the
 * server's line, and the button to the app's own "Confirm who you are" screen. It stands in the place of Accept
 * (`main`), or beside something drawn greyed out. Each screen that shows it reads the server again when she comes
 * back, so it goes away by itself once she has passed.
 */
export function IdNeeded({ needed, main = false, before }: { needed: AppIdNeeded; main?: boolean; /** Called right before the button leads on: a box that lies over the screen puts itself away first. */ before?: () => void }) {
  return (
    <>
      <Words>{needed.line}</Words>
      {needed.button ? (
        <Button
          label={needed.button}
          kind={main ? "main" : "plain"}
          onPress={() => {
            before?.();
            router.push("/identity");
          }}
        />
      ) : null}
    </>
  );
}
