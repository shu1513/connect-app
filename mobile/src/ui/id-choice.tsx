import { useRef, useState } from "react";
import type { AppHostingDone, AppIdChoice } from "../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { Button, Card, Heading, Notice, Tick } from "@/ui/pieces";

/**
 * A host's choice "Only people who have confirmed their ID." outside her Hosting screen
 * (plans/203-after-a-bad-call.md, part B): the box "Who can ask me for a call", with its tick and "Save", on the
 * screen after a call and on a report's thank-you, once she has blocked or reported two of the people of her last
 * five calls. The same tick as on Hosting, saved at the same address. Every word is the server's.
 *
 * `onSaved`: told what the server said, and whether the choice is on now (the box then goes).
 */
export function IdChoice({ choice, disabled = false, onSaved }: { choice: AppIdChoice; disabled?: boolean; onSaved: (said: string, on: boolean) => void }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const sending = useRef(false);

  async function save() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    const chosen = on;
    const answer = await ask<AppHostingDone>("/api/app/hosting/verified-only", { body: { on: chosen } });
    sending.current = false;
    setBusy(false);
    if (answer.ok && typeof answer.data?.said === "string" && answer.data.said.trim() !== "") onSaved(answer.data.said, chosen);
    else setProblem(answer.ok ? unreachable() : answer.message);
  }

  return (
    <Card>
      <Heading>{choice.title}</Heading>
      <Tick label={choice.label} checked={on} onChange={setOn} />
      {problem ? <Notice>{problem}</Notice> : null}
      <Button label={choice.save} kind="plain" busy={busy} disabled={disabled} onPress={() => void save()} />
    </Card>
  );
}
