import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlockSure } from "@/components/block-sure";
import { SitePage } from "@/components/site-page";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { reportedOf } from "@/lib/safety/report-form";
import { reportPictureState } from "@/lib/safety/report-picture";
import { pictureSaid, yourReportSaid } from "@/lib/safety/report-words";
import { blockSaidIn, reportSaidIn } from "@/lib/safety/said";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { blockReportedAction } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "report").receiptTitle };
}

export const dynamic = "force-dynamic";

/**
 * The page of a report its reporter made about a person: the thank-you with the report's number
 * (plans/62-stand-in-hosts.md, part 2, decision 13), and the place where the reporter can add one
 * picture while the report is open. Someone who reported in the phone app is sent here by the app's
 * "Add a picture on the website", and logs in first if the browser does not know them.
 *
 * When the block that follows a report did not go through cleanly (plans/49-messaging.md, part 2),
 * the page also has a "Block" button for the person the report was about. Not every place a report
 * is made from has such a button (a host's page has none), so the page brings its own.
 *
 * Only the person who made the report gets it. The forms send nothing but the report's number:
 * who is blocked, and which report gets the picture, is looked up again on the server for the
 * person who is logged in. The sentence shown was signed for this very page, because the report's
 * number is part of the page's address.
 *
 * In the reader's language (plans/171, part 4, piece 4g: the areas "report", "report-terms" and "block"). The
 * sentence in the address was made in the reader's language by the step that sent them here, and is shown as it is.
 */
export default async function ReportSavedPage(props: PageProps<"/report/saved/[reference]">) {
  const { reference: given } = await props.params;
  const reference = /^[0-9]{1,12}$/.test(given) ? Number(given) : 0;
  const user = await requireUser(`/report/saved/${reference}`);
  // Someone else's report, and a number that is no report, give the same answer.
  if (!(await reportedOf(user.id, reference))) notFound();
  const query = await props.searchParams;
  const notice = readNotice(`/report/saved/${reference}`, query);
  // The picture: a form while the report is open and has none; nothing at all for the two reasons that take none.
  const picture = await reportPictureState(user.id, reference);
  // The "Block" button is asked for in the address. An upload carries that on, so the button is still there afterwards.
  const block = query.block === "1";
  const language = await viewerLanguage();
  const said = reportSaidIn(language);
  const blocking = blockSaidIn(language);
  const pictures = pictureSaid(said);

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{said.own.receiptTitle}</h1>
      <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" role="status" data-report-receipt={reference}>
        {notice ?? yourReportSaid(said, reference)}
      </p>
      {picture === "may_add" && (
        // A plain form to an address of its own: a picture does not fit into the app's ordinary forms.
        <form method="post" action={`/api/report/${reference}/picture${block ? "?block=1" : ""}`} encType="multipart/form-data" className="mt-6 text-sm" data-report-picture="form">
          <h2 className="font-semibold">{pictures.title}</h2>
          <p className="mt-1 opacity-70">{pictures.words}</p>
          <label className="mt-2 block">
            {pictures.choose}
            <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
          </label>
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
            {pictures.button}
          </button>
        </form>
      )}
      {picture === "has_one" && (
        <p className="mt-6 text-sm" data-report-picture="added">
          {pictures.has}
        </p>
      )}
      {block && (
        <form action={blockReportedAction} className="mt-6 text-sm">
          <input type="hidden" name="reference" value={reference} />
          <p className="opacity-70">{said.terms.receiptBlock}</p>
          {/* The button asks first, as every "Block" on the website does: a report of long ago, an unblock and a new
              booking, and this block can cost the late charge (plans/143). */}
          <span data-block-reported>
            <BlockSure label={blocking.own.labelNobody} className="mt-2 rounded border border-neutral-500 px-3 py-1.5" sure={{ title: blocking.own.titleNobody, words: said.terms.receiptBlock, yes: blocking.own.yes, no: blocking.shared.notNow }} />
          </span>
        </form>
      )}
      <p className="mt-6 text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {words(language, "frame").home}
        </Link>
      </p>
      <p className="mt-2 text-sm opacity-70">{said.own.danger}</p>
    </SitePage>
  );
}
