import type { AppCallsPause } from "../../../src/lib/app-door/types";
import { Button, Card, Heading } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * The box of a host who is not taking calls after missed calls (plans/99-host-misses-calls.md, part 2), on the
 * home screen and the Hosting screen: the website's box, with the server's own sentences. A moment in a
 * sentence is written in the phone's time. The button is there only while she can lift the pause herself;
 * what a press does is the screen's (it sends the step and reads everything again).
 */
export function CallsPauseBox({ box, busy, onPress }: { box: AppCallsPause; busy: boolean; onPress: () => void }) {
  return (
    <Card>
      <Heading>{box.title}</Heading>
      {box.paragraphs.map((parts, index) => (
        <Sentence key={index} parts={parts} />
      ))}
      {box.button ? <Button label={box.button} busy={busy} onPress={onPress} /> : null}
    </Card>
  );
}
