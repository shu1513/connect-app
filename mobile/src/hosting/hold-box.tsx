import type { AppHold } from "../../../src/lib/app-door/types";
import { backInApp, openWebsite } from "@/lib/website";
import { Button, Card, Words } from "@/ui/pieces";

/**
 * The box of a host who is on hold (plans/179-someone-else-took-my-call-without-staff.md, part 3), on the home
 * screen and the Hosting screen: the server's sentence, and the button to the face check that lifts the hold. The
 * check is the website's page (Amazon's screen has no version for the app), opened over the app; when she comes
 * back, the screen reads everything again (an Android phone's browser tab answers at once, so that is waited for).
 */
export function HoldBox({ box, onBack }: { box: AppHold; onBack: () => void }) {
  return (
    <Card>
      <Words>{box.sentence}</Words>
      <Button label={box.button} onPress={() => void openWebsite(box.page).then(backInApp).then(onBack)} />
    </Card>
  );
}
