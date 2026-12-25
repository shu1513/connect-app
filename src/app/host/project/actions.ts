"use server";

import { redirect } from "next/navigation";
import type { Language } from "@/lib/home/languages";
import { withNotice } from "@/lib/notice";
import { removePicture } from "@/lib/projects/pictures";
import { changePost, removePost, writePost } from "@/lib/projects/posts";
import { changeProject, endProject, startProject } from "@/lib/projects/projects";
import { PROJECT_REFUSALS } from "@/lib/projects/refusal-words";
import { ProjectError } from "@/lib/projects/rules";
import { projectSaid } from "@/lib/projects/said";
import { requireActiveUser, requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { PostFormState } from "./post-form-state";

const PAGE = "/host/project";

function back(path: string, text: string): never {
  redirect(withNotice(path, text));
}

/**
 * What a step that failed says, in the reader's language (plans/171, piece 4k): a refusal says its own sentence;
 * "Something went wrong. …" is the word of a request's steps (the area "request-refusals": a sentence stands once).
 */
function problem(error: unknown, language: Language): string {
  if (error instanceof ProjectError) return refusalSaid(error, language);
  console.error("[projects] action failed", error);
  return words(language, "request-refusals").wentWrong;
}

/** The three link boxes of a post's form. */
const linksOf = (formData: FormData): string[] => formData.getAll("link").map((value) => String(value));
/** The project a form was drawn for. The library checks that it is this host's running one. */
const projectOf = (formData: FormData): string => String(formData.get("projectId") ?? "");

/**
 * Every action here takes the host from the login, never from the form, and the library decides
 * again whether she may do it. Writing needs an account that is not paused; removing a post and
 * ending a project do not, and neither depends on the founder's switch.
 *
 * What a step answers with travels in the address, said in her language (the area "project").
 */
export async function startProjectAction(formData: FormData) {
  const user = await requireActiveUser(PAGE);
  const { language, project: said } = await projectSaid();
  let notice: string = said.done.started;
  try {
    await startProject({ hostId: user.id, name: String(formData.get("name") ?? ""), description: String(formData.get("description") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(PAGE, notice);
}

export async function changeProjectAction(formData: FormData) {
  const user = await requireActiveUser(PAGE);
  const { language, project: said } = await projectSaid();
  let notice: string = said.done.saved;
  try {
    await changeProject({ hostId: user.id, projectId: projectOf(formData), name: String(formData.get("name") ?? ""), description: String(formData.get("description") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(PAGE, notice);
}

export async function endProjectAction(formData: FormData) {
  const user = await requireUser(PAGE);
  const { language, project: said, refusals } = await projectSaid();
  if (formData.get("sure") !== "on") back(PAGE, refusals.tickFirst);
  let notice: string = said.done.ended;
  try {
    await endProject({ hostId: user.id, projectId: projectOf(formData), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(PAGE, notice);
}

/**
 * The two actions of the post form (post-form.tsx). Unlike the others they do not send the
 * browser on when the server refuses: they answer with the reason and with what was typed, so a
 * long post is never lost. A post that was saved sends the browser on, as everywhere.
 */
function refused(error: unknown, formData: FormData, language: Language): PostFormState {
  return { error: problem(error, language), text: String(formData.get("text") ?? ""), links: linksOf(formData) };
}

/** Said in the form itself, so a host whose account was paused while she was typing keeps her draft. (Every other action sends a paused account to the page that explains the pause.) */
const PAUSED = new ProjectError(PROJECT_REFUSALS.pausedWrite);

export async function writePostAction(_state: PostFormState, formData: FormData): Promise<PostFormState> {
  const user = await requireUser(PAGE);
  const { language, project: said } = await projectSaid();
  if (user.paused) return refused(PAUSED, formData, language);
  try {
    await writePost({ hostId: user.id, projectId: projectOf(formData), text: String(formData.get("text") ?? ""), links: linksOf(formData), now: new Date() });
  } catch (error) {
    return refused(error, formData, language);
  }
  back(PAGE, said.done.posted);
}

export async function changePostAction(_state: PostFormState, formData: FormData): Promise<PostFormState> {
  const postId = String(formData.get("postId") ?? "");
  // Someone who has to log in first comes back to the post's own page. The id is only used in an address of our own.
  const user = await requireUser(/^[0-9a-f-]{36}$/i.test(postId) ? `${PAGE}/posts/${postId}` : PAGE);
  const { language, project: said } = await projectSaid();
  if (user.paused) return refused(PAUSED, formData, language);
  try {
    await changePost({ hostId: user.id, postId, text: String(formData.get("text") ?? ""), links: linksOf(formData), now: new Date() });
  } catch (error) {
    return refused(error, formData, language);
  }
  back(PAGE, said.done.postSaved);
}

export async function removePostAction(formData: FormData) {
  const user = await requireUser(PAGE);
  // A post of an earlier project is removed from that project's list, and the host comes back to it. The id is only used in an address of our own.
  const earlier = String(formData.get("earlier") ?? "");
  const { language, project: said } = await projectSaid();
  let notice: string = said.done.postRemoved;
  try {
    await removePost({ hostId: user.id, postId: String(formData.get("postId") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(/^[0-9a-f-]{36}$/i.test(earlier) ? `${PAGE}?project=${earlier}` : PAGE, notice);
}

/** The host removes one of her pictures, or clears away one that was not accepted. Like removing a post, this is always possible. */
export async function removePictureAction(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  // Back to the post's own page. The id is only used in an address of our own.
  const page = /^[0-9a-f-]{36}$/i.test(postId) ? `${PAGE}/posts/${postId}` : PAGE;
  const user = await requireUser(page);
  const { language, project: said } = await projectSaid();
  let notice: string = said.done.pictureRemoved;
  try {
    await removePicture({ hostId: user.id, pictureId: String(formData.get("pictureId") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  back(page, notice);
}
