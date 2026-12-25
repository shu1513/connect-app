/**
 * What a project's pages say, in a reader's language
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k, first half): the four areas of a project,
 * read for whoever looks at the page.
 *
 * For the server only: it reads the translation files, and for a page the reader's language. ONLY THE WEBSITE's
 * pages read it: the phone apps show nothing of a project, and no file of their door may import this one.
 */
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { StartProblem } from "./projects";
import { ProjectError } from "./rules";

/** For a step that already asked for its reader's language. */
export function projectSaidIn(language: Language) {
  return { language, project: words(language, "project"), diary: words(language, "project-diary"), terms: words(language, "project-terms"), refusals: words(language, "project-refusals") };
}
export type ProjectSaid = ReturnType<typeof projectSaidIn>;

/** For a page or a form's step of the website: in the language of whoever reads it. */
export async function projectSaid(): Promise<ProjectSaid> {
  return projectSaidIn(await viewerLanguage());
}

/** Why she cannot start a project right now (`startProblem`, ./projects.ts), said in the reader's language. */
export function startProblemSaid(problem: StartProblem, language: Language): string {
  return refusalSaid(new ProjectError(problem), language);
}
