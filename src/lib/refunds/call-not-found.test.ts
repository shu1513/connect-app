import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The phone apps' address for a refund request, with everything it asks stood in for: only what it answers when a
// step refuses is tried here (plans/171, part 4, piece 4a). The steps themselves ask the database; the check
// scripts cover them.
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
// (The gate's own two questions, the switches and who is signed in, are never asked: `appRequest` is stood in for.)
vi.mock("@/lib/safety/switches", () => ({ switches: vi.fn() }));
vi.mock("@/lib/session", () => ({ signedInFrom: vi.fn() }));
const steps = vi.hoisted(() => ({ askForRefund: vi.fn(), answerRequest: vi.fn(), declineRequest: vi.fn() }));
vi.mock("@/lib/app-door/gate", async () => {
  const real = await vi.importActual<typeof import("@/lib/app-door/gate")>("@/lib/app-door/gate");
  return { ...real, appRequest: async () => ({ person: { id: "host-or-customer" }, language: "en" }) };
});
vi.mock("@/lib/app-door/refund", () => ({ answerQuestion: vi.fn(), declineQuestion: vi.fn(), refundRecordFor: vi.fn() }));
vi.mock("@/lib/call-page/answer-after", () => ({ afterQuestion: vi.fn(), answerAfterCharge: vi.fn() }));
vi.mock("@/lib/refunds/give-back", () => ({ giveMoneyBack: vi.fn() }));
vi.mock("@/lib/refunds/requests", async () => ({ ...(await vi.importActual<typeof import("./rules")>("./rules")), ...steps }));

import { POST } from "@/app/api/app/calls/[id]/refund/[step]/route";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { isRefusal } from "@/lib/home/refusal";
import { CALL_NOT_FOUND, RequestError } from "./rules";

const CALL = "0b7f4a52-6d1c-4c58-9f0e-3a2b1c4d5e6f";
const source = (path: string) => readFileSync(path, "utf8");

/** One step of the address, sent as the app sends it; what came back as its number and, for a refusal, its code and sentence. */
async function press(step: string, body: Record<string, unknown>) {
  const reply = await POST(new Request(`https://connect.example/api/app/calls/${CALL}/refund/${step}`, { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: CALL, step }) });
  const read = reply.status === 503 ? null : ((await reply.json()) as { error?: { code: string; message: string } });
  return { status: reply.status, code: read?.error?.code ?? null, message: read?.error?.message ?? null };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const step of Object.values(steps)) step.mockReset();
});

describe('a refund step that says "Call not found." is "not found" to the phone apps, by its name (plans/171, part 4, piece 4a)', () => {
  it("the name is the sentence as it stands once, and reads as before", () => {
    expect(CALL_NOT_FOUND).toBe("Call not found.");
    expect(CALL_NOT_FOUND).toBe(ENDED_REFUSALS.callNotFound);
    expect(new RequestError(CALL_NOT_FOUND).message).toBe("Call not found.");
    expect(isRefusal(new RequestError(CALL_NOT_FOUND), CALL_NOT_FOUND)).toBe(true);
    expect(isRefusal(new RequestError("Choose a reason."), CALL_NOT_FOUND)).toBe(false);
    // Thrown with the name, and asked by the name: the English text is compared nowhere.
    expect(source("src/lib/refunds/requests.ts").match(/throw new RequestError\(CALL_NOT_FOUND\)/g)).toHaveLength(2);
    expect(source("src/lib/refunds/requests.ts")).not.toContain('"Call not found."');
    const route = source("src/app/api/app/calls/[id]/refund/[step]/route.ts");
    // Every other refusal says its own sentence in the asker's language (piece 4f).
    expect(route).toContain('isRefusal(error, CALL_NOT_FOUND) ? notFound(language) : refuseWith("not_valid", error, language)');
    expect(route).not.toContain("error.message");
    expect(route).not.toContain("error.message ===");
  });

  for (const [step, thrower, body] of [
    ["ask", "askForRefund", { reason: "other", note: "The call broke up." }],
    ["answer", "answerRequest", { sure: true, answers: [] }],
    ["decline", "declineRequest", { sure: true }],
  ] as const) {
    it(`${step}: somebody else's call is "not found", in the door's own sentence, as before`, async () => {
      steps[thrower].mockRejectedValue(new RequestError(CALL_NOT_FOUND));
      expect(await press(step, body)).toEqual({ status: 404, code: "not_found", message: "Not found." });
      // A text that only reads the same, made the old way, is the same refusal: it is its own sentence.
      steps[thrower].mockRejectedValue(new RequestError("Call not found."));
      expect(await press(step, body)).toEqual({ status: 404, code: "not_found", message: "Not found." });
    });

    it(`${step}: every other refusal is "not valid", with its own English sentence, as before`, async () => {
      for (const text of ["Choose a reason.", "There is no refund request on this call.", "Call not found", "call not found.", "Call not found. "]) {
        steps[thrower].mockRejectedValue(new RequestError(text));
        expect(await press(step, body), text).toEqual({ status: 400, code: "not_valid", message: text });
      }
    });

    it(`${step}: an error that is no refusal is never read as one, whatever it says`, async () => {
      steps[thrower].mockRejectedValue(new Error("Call not found."));
      expect(await press(step, body)).toEqual({ status: 503, code: null, message: null });
    });
  }
});
