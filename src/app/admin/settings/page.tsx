import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { ENGLISH, LANGUAGES } from "@/lib/home/languages";
import { readNotice } from "@/lib/notice";
import { POST_NETWORKS } from "@/lib/posts/rules";
import { NETWORK_NAMES } from "@/lib/posts/views";
import { memberSecretSet, qualityMemberSwitch } from "@/lib/quality-member/switch";
import { faceCheckConfigured } from "@/lib/safety/face-services";
import { switches } from "@/lib/safety/switches";
import { requireMaster } from "@/lib/session";
import { AdminFrame } from "../admin-frame";
import { qualityMemberSwitchAction } from "../connection/actions";
import { projectsSwitchAction, tipsSwitchAction } from "../projects/actions";
import {
  accountDeletionAction,
  appSwitchesAction,
  faceCheckSwitchAction,
  membershipsSwitchAction,
  openLanguagesAction,
  ownCurrencySwitchAction,
  pageVisitsAction,
  postResultsSwitchAction,
  postsSwitchAction,
  sixCountriesSwitchAction,
  switchesAction,
  textPostsSwitchAction,
  timeWaitsSwitchAction,
  tipCardFeeSwitchAction,
} from "../reports/actions";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

/**
 * Every switch of the site, on one page (plans/178-admin-for-a-support-team.md, part 2). They stood on "Reports and
 * safety", "Projects" and "Connection record"; each form and each action is the one it was. What a switch does is
 * in docs/admin-handbook.md, not on the page.
 */
export default async function AdminSettingsPage(props: PageProps<"/admin/settings">) {
  await requireMaster();
  const notice = readNotice("/admin/settings", await props.searchParams);
  const [current, position] = await Promise.all([switches(), qualityMemberSwitch()]);
  // The hosts named for memberships, for projects and for a host's own currency, shown by their handle.
  const named = [...new Set([...current.membershipsHosts, ...current.projectsHosts, ...current.ownCurrencyHosts])];
  const handles = named.length ? await db.select({ userId: schema.hostProfiles.userId, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, named)) : [];
  const handlesOf = (ids: string[]) => handles.filter((host) => ids.includes(host.userId)).map((host) => host.handle).join(", ");
  const field = "mt-1 rounded border border-neutral-400 bg-transparent px-2 py-1";
  const button = "rounded border border-neutral-500 px-3 py-1.5";
  const title = "mt-10 scroll-mt-4 text-lg font-semibold";
  const form = "mt-2 space-y-2 text-sm";
  const tick = "flex items-center gap-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Settings</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Stop switches</h2>
      <form action={switchesAction} className={form} data-setting="stop">
        <label className={tick}>
          <input type="checkbox" name="requestsOff" defaultChecked={current.requestsOff} /> No new requests for calls
        </label>
        <label className={tick}>
          <input type="checkbox" name="joiningOff" defaultChecked={current.joiningOff} /> Nobody can join a call
        </label>
        {/* Says that this form has the box below: a form from before it existed leaves the switch for messages alone. */}
        <input type="hidden" name="hasConversationsOff" value="1" />
        <label className={tick}>
          <input type="checkbox" name="conversationsOff" defaultChecked={current.conversationsOff} /> No messages between hosts and customers
        </label>
        <button type="submit" className={button}>
          Save switches
        </button>
      </form>

      <h2 className={title}>Memberships</h2>
      <form action={membershipsSwitchAction} className={form} data-setting="memberships">
        <label className="block">
          Memberships are
          <select name="memberships" defaultValue={current.memberships} className={`${field} ml-2`}>
            <option value="off">off</option>
            <option value="named">on for the hosts named below</option>
            <option value="everyone">on for everyone</option>
          </select>
        </label>
        <label className="block">
          Named hosts, by their handle, with commas between
          <input name="hosts" defaultValue={handlesOf(current.membershipsHosts)} className={`${field} block w-full max-w-md`} />
        </label>
        <button type="submit" className={button}>
          Save memberships switch
        </button>
      </form>

      <h2 className={title}>Projects</h2>
      <form action={projectsSwitchAction} className={form} data-setting="projects">
        <label className="block">
          Projects are
          <select name="projects" defaultValue={current.projects} className={`${field} ml-2`}>
            <option value="off">off</option>
            <option value="named">on for the hosts named below</option>
            <option value="everyone">on for everyone</option>
          </select>
        </label>
        <label className="block">
          Named hosts, by their handle, with commas between
          <input name="hosts" defaultValue={handlesOf(current.projectsHosts)} className={`${field} block w-full max-w-md`} />
        </label>
        <button type="submit" className={button}>
          Save projects switch
        </button>
      </form>

      <h2 className={title}>Tips</h2>
      <form action={tipsSwitchAction} className={form} data-setting="tips" data-tips-switch>
        <label className="block">
          Tips are
          <select name="tips" defaultValue={current.tipsOff ? "off" : "on"} className={`${field} ml-2`}>
            <option value="on">on</option>
            <option value="off">off</option>
          </select>
        </label>
        <button type="submit" className={button}>
          Save tips switch
        </button>
      </form>

      {/* The two switches of plans/182-a-hosts-own-currency.md (part 14): both born closed. */}
      <h2 className={title}>A host&apos;s own currency</h2>
      <form action={ownCurrencySwitchAction} className={form} data-setting="own-currency">
        <label className="block">
          A host&apos;s own currency is
          <select name="ownCurrency" defaultValue={current.ownCurrency} className={`${field} ml-2`}>
            <option value="off">off</option>
            <option value="named">on for the hosts named below</option>
            <option value="everyone">on for everyone</option>
          </select>
        </label>
        <label className="block">
          Named hosts, by their handle, with commas between
          <input name="hosts" defaultValue={handlesOf(current.ownCurrencyHosts)} className={`${field} block w-full max-w-md`} />
        </label>
        <button type="submit" className={button}>
          Save own currency switch
        </button>
      </form>

      <h2 className={title}>US-dollar tip fee by the card</h2>
      <form action={tipCardFeeSwitchAction} className={form} data-setting="tip-card-fee">
        <label className="block">
          US-dollar tip fee by the card is
          <select name="tipCardFee" defaultValue={current.tipCardFee ? "on" : "off"} className={`${field} ml-2`}>
            <option value="on">on</option>
            <option value="off">off</option>
          </select>
        </label>
        <button type="submit" className={button}>
          Save tip fee switch
        </button>
      </form>

      <h2 className={title}>Hosts&apos; videos as posts</h2>
      <form action={postsSwitchAction} className={form} data-setting="video-posts">
        {POST_NETWORKS.map((network) => (
          <label key={network} className={tick}>
            <input type="checkbox" name={`posts-${network}`} defaultChecked={current.postsNetworks.includes(network)} /> {NETWORK_NAMES[network]}
          </label>
        ))}
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Hosts&apos; text posts</h2>
      <form action={textPostsSwitchAction} className={form} data-setting="text-posts">
        <label className={tick}>
          <input type="checkbox" name="textPosts" defaultChecked={current.textPosts} /> Hosts can write text posts
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>
      {/* Counting post results (plans/161-post-results.md, choice A): born on. */}
      <form action={postResultsSwitchAction} className="mt-4 space-y-2 text-sm" data-setting="post-results" data-post-results-switch>
        <label className={tick}>
          <input type="checkbox" name="postResults" defaultChecked={current.postResults} /> Count post results
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>The phone apps</h2>
      <form action={appSwitchesAction} className={form} data-setting="apps">
        <label className="block">
          Memberships in the apps are
          <select name="appMemberships" defaultValue={current.appMemberships} className={`${field} ml-2`}>
            <option value="on">on</option>
            <option value="use_only">on, but nothing is bought in the app</option>
            <option value="off">off</option>
          </select>
        </label>
        <label className={tick}>
          <input type="checkbox" name="appTips" defaultChecked={current.appTips} /> Tips in the apps
        </label>
        <label className={tick}>
          <input type="checkbox" name="appAvailableNow" defaultChecked={current.appAvailableNow} /> &quot;Available now&quot; in the apps
        </label>
        <label className={tick}>
          <input type="checkbox" name="appConversations" defaultChecked={current.appConversations} /> Messages in the apps
        </label>
        <label className="block">
          The oldest version of the app still allowed, such as 1.2.0 (empty: every version)
          <input name="appOldestVersion" defaultValue={current.appOldestVersion} className={`${field} block w-40`} />
        </label>
        <button type="submit" className={button}>
          Save the phone apps&apos; switches
        </button>
      </form>

      <h2 id="languages" className={title}>
        Languages
      </h2>
      <form action={openLanguagesAction} className={form} data-setting="languages" data-open-languages>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
          {LANGUAGES.filter((language) => language.code !== ENGLISH).map((language) => (
            <label key={language.code} className={tick}>
              <input type="checkbox" name="open" value={language.code} defaultChecked={current.openLanguages.includes(language.code)} /> {language.english}
            </label>
          ))}
        </div>
        <p className="flex flex-wrap items-center gap-4">
          <button type="submit" className={button}>
            Save the open languages
          </button>
          <Link href="/language?next=%2Fadmin%2Fsettings%23languages" className="underline underline-offset-2">
            Look at the site in a language
          </Link>
        </p>
      </form>

      <h2 className={title}>Deleting an account</h2>
      <form action={accountDeletionAction} className={form} data-setting="account-deletion">
        <label className={tick}>
          <input type="checkbox" name="accountDeletion" defaultChecked={current.accountDeletion} /> People can delete their own account
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Visits to host pages</h2>
      <form action={pageVisitsAction} className={form} data-setting="page-visits">
        <label className={tick}>
          <input type="checkbox" name="pageVisits" defaultChecked={current.pageVisitsOnAt !== null} /> Count visits to host pages
          {current.pageVisitsOnAt && <span className="opacity-70">(on since {current.pageVisitsOnAt.toISOString().slice(0, 16).replace("T", " ")} UTC)</span>}
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Face check before a call</h2>
      {/* The one fact staff cannot see anywhere else: whether the outside services the check needs have their settings. */}
      <p className="mt-1 text-sm" data-face-check-set-up={faceCheckConfigured() ? "yes" : "no"}>
        {faceCheckConfigured() ? "It is set up." : <strong>It is NOT set up.</strong>}
      </p>
      <form action={faceCheckSwitchAction} className={form} data-setting="face-check">
        <label className={tick}>
          <input type="checkbox" name="faceCheck" defaultChecked={!current.faceCheckOff} /> The face check is on
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Hosts in six more countries</h2>
      <form action={sixCountriesSwitchAction} className={form} data-setting="six-countries">
        <label className={tick}>
          <input type="checkbox" name="sixCountries" defaultChecked={!current.sixCountriesOff} /> People can apply from the six countries
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Notify me when a time opens</h2>
      <form action={timeWaitsSwitchAction} className={form} data-setting="time-waits">
        <label className={tick}>
          <input type="checkbox" name="timeWaits" defaultChecked={!current.timeWaitsOff} /> Customers can ask to be told when a time opens
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className={title}>Connection record</h2>
      {!memberSecretSet() && (
        <p className="mt-1 text-sm" data-secret-missing>
          <strong>The program&apos;s secret (QUALITY_MEMBER_SECRET) is not set on this server: no new grades are saved.</strong>
        </p>
      )}
      <form action={qualityMemberSwitchAction} className={form} data-setting="connection">
        <label className={tick}>
          <input type="radio" name="position" value="off" defaultChecked={position === "off"} /> Off
        </label>
        <label className={tick}>
          <input type="radio" name="position" value="record" defaultChecked={position === "record"} /> Record only
        </label>
        <label className={tick}>
          <input type="radio" name="position" value="on" defaultChecked={position === "on"} /> On
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>
    </AdminFrame>
  );
}
