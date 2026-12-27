import type { ReactNode } from "react";
import type { ThreeKey, ThreeState } from "@/lib/home/hosting-frame-words";
import { Marked } from "./marked";
import { warm } from "./warm-ui";

/**
 * One of the three large steps as it is drawn. `said`: the step's whole reading, with what only a screen reader
 * is told marked in it ("<sr>Done:</sr> Create my account"). `under`: what there is to press for the step, on
 * the Hosting page.
 */
export type DrawnStep = { key: ThreeKey; state: ThreeState; said: string; under?: ReactNode };

/**
 * The three large steps of starting out (plans/180-three-large-steps.md), wherever they stand: beside the form on
 * "Create my account", "Check your email" and the welcome step, and in "Getting started" on the Hosting page.
 *
 * A finished step is a green circle with a white tick, and the line that leads on from it is green. The step she
 * is on is a green circle with its number, its name bold. A step to come is a white circle with a grey number and
 * a grey name. (The founder, 26 December 2026. The look is in warm-ui.css.)
 *
 * A step is words, never a link: a step to come cannot be opened before the one before it is done, and what there
 * is to press stands under the step.
 *
 * `beside`: the steps stand beside a form (`SitePage`'s `beside`): at its left on a computer, a row above it on a
 * phone. `label`: the list's name for a screen reader, where no heading stands over it.
 */
export function StartSteps({ steps, beside = false, label }: { steps: readonly DrawnStep[]; beside?: boolean; label?: string }) {
  return (
    // (role="list": without its numbers a list is not read out as a list by every screen reader.)
    <ol role="list" className={beside ? `${warm.steps} ${warm.stepsBeside}` : warm.steps} aria-label={label} data-start-steps>
      {steps.map((step, at) => (
        <li key={step.key} className={warm.step} data-start-step={step.key} data-start-done={step.state === "done" ? "yes" : "no"} data-state={step.state} aria-current={step.state === "now" ? "step" : undefined}>
          <span aria-hidden className={warm.stepDot}>
            {step.state === "done" ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12.5l5.5 5.5L20 7" />
              </svg>
            ) : (
              at + 1
            )}
          </span>
          <div className={warm.stepText}>
            <p className={warm.stepName}>
              <Marked sentence={step.said} marks={{ sr: (told) => <span className="sr-only">{told}</span> }} />
            </p>
            {step.under}
          </div>
        </li>
      ))}
    </ol>
  );
}
