import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiaryPicture } from "@/components/diary-picture";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { readNotice } from "@/lib/notice";
import { fixedLine, fullLine, postFormSaid } from "@/lib/projects/lines";
import { picturesOf } from "@/lib/projects/pictures";
import { postForHost } from "@/lib/projects/posts";
import { linksOf, PICTURE, PROJECT } from "@/lib/projects/rules";
import { projectSaid } from "@/lib/projects/said";
import { projectsOnFor } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { changePostAction, removePictureAction, removePostAction } from "../../actions";
import { PostForm } from "../../post-form";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "project").post.title };
}

/**
 * One post of the host's diary, to change or remove, and its pictures. Someone else's post, a removed one and one that does not exist are all "not found".
 *
 * Every sentence in the reader's language (plans/171, piece 4k): the areas "project" and "project-terms", which
 * only the website reads. What a check said about a picture is shown as the checking service wrote it.
 */
export default async function HostPostPage(props: PageProps<"/host/project/posts/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(`/host/project/posts/${id}`);
  // While projects are not switched on for her, her own project pages are gone too (plans/69, choice U).
  const found = (await projectsOnFor(user.id)) ? await postForHost(user.id, id) : null;
  if (!found) notFound();
  const { post, project } = found;
  const notice = readNotice(`/host/project/posts/${post.id}`, await props.searchParams);
  const links = linksOf(post.links);
  const { language, project: mine, terms } = await projectSaid();
  const said = mine.post;
  // Why this post cannot be changed right now, if it cannot, with what the app's people wrote about it. Removing is always possible.
  const fixed = fixedLine({ hidden: post.hiddenAt !== null, note: post.hiddenNote }, project.status === "running", mine, language);
  const pictures = (await picturesOf([post.id], { forHost: true })).get(post.id) ?? [];
  // A picture that was not accepted is not one of the post's four.
  const counted = pictures.filter((picture) => picture.state !== "refused").length;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host/project" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {mine.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{said.title}</h1>
      <p className="mt-1 text-sm opacity-70">
        <Sentence parts={sentenceParts(said.writtenIn, { project: project.name }, { when: post.createdAt.toISOString() }, language)} />
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Always drawn, in the same place: see `closed` in post-form.tsx. */}
      <PostForm
        action={changePostAction}
        hidden={{ name: "postId", value: post.id }}
        text={post.text}
        links={links}
        button={said.save}
        said={postFormSaid(mine, language)}
        closed={fixed}
        rows={10}
        textMax={PROJECT.postTextMax}
        linksMax={PROJECT.linksMax}
        linkMax={PROJECT.linkMax}
      />

      <section className="mt-8 border-t border-neutral-400/40 pt-4" data-pictures>
        <h2 className="text-lg font-semibold">{said.pictures}</h2>
        <p className="mt-1 text-sm opacity-70">
          {say(terms.pictures, { most: PICTURE.perPost, app: APP_NAME }, language)}
        </p>
        {pictures.length > 0 && (
          <ul className="mt-3 space-y-3">
            {pictures.map((picture) => (
              <li key={picture.id} className="rounded border border-neutral-400 p-3 text-sm" data-picture={picture.state}>
                {picture.state === "refused" ? (
                  <>
                    <p className="text-amber-700">{said.refused}</p>
                    {picture.checkDetail && <p className="mt-1 opacity-70">{say(said.checkSaid, { detail: picture.checkDetail }, language)}</p>}
                  </>
                ) : picture.held ? (
                  <p className="text-amber-700">{say(said.held, { app: APP_NAME }, language)}</p>
                ) : (
                  <>
                    <DiaryPicture id={picture.id} width={picture.width} height={picture.height} small />
                    <p className="mt-2">{picture.state === "shown" ? said.shown : said.beingChecked}</p>
                  </>
                )}
                <form action={removePictureAction} className="mt-2">
                  <input type="hidden" name="postId" value={post.id} />
                  <input type="hidden" name="pictureId" value={picture.id} />
                  <button type="submit" className="underline underline-offset-2">
                    {picture.state === "refused" ? said.clearAway : said.removePicture}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {fixed ? (
          <p className="mt-3 text-sm opacity-70">{said.noMore}</p>
        ) : counted >= PICTURE.perPost ? (
          <p className="mt-3 text-sm opacity-70">{fullLine(mine, language)}</p>
        ) : (
          // A plain form to an address of its own: a picture does not fit into the app's ordinary forms.
          <form method="post" action={`/host/project/posts/${post.id}/pictures`} encType="multipart/form-data" className="mt-3 text-sm">
            <label className="block">
              {said.add}
              <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
            </label>
            <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
              {said.addButton}
            </button>
          </form>
        )}
      </section>

      <form action={removePostAction} className="mt-8 border-t border-neutral-400/40 pt-4 text-sm">
        <input type="hidden" name="postId" value={post.id} />
        <button type="submit" className="underline underline-offset-2">
          {said.remove}
        </button>
        <span className="ml-2 opacity-70">{say(terms.removeMeans, { app: APP_NAME }, language)}</span>
      </form>
    </SitePage>
  );
}
