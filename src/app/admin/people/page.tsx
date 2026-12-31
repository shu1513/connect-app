import type { Metadata } from "next";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { readNotice } from "@/lib/notice";
import { hostCountryName } from "@/lib/profiles/countries";
import { languageNames } from "@/lib/profiles/languages";
import { photosForAdmin } from "@/lib/profiles/photo";
import { removalState, type RemovalState } from "@/lib/profiles/wiping";
import { YOUTUBE_INTRO } from "@/lib/intro/rules";
import { countsForLive, INSTAGRAM_PHOTO, INSTAGRAM_SIGN_IN, refusedBioChecks, YOUTUBE_PHOTO, YOUTUBE_SIGN_IN } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { KEPT_WORDS, refusedForStaff } from "@/lib/safety/id-claims";
import { MISSED_CALLS_WORDS } from "@/lib/missed-calls/words";
import { identityState } from "@/lib/safety/identity";
import { switches } from "@/lib/safety/switches";
import { requireAdmin } from "@/lib/session";
import { RULES } from "@/lib/terms";
import { asPriceCurrency, topPriceOf } from "@/lib/payments/pricing";
import { hourOf } from "@/lib/home/hourly-price";
import { moneyText } from "@/lib/home/money";
import { closeAccountAction, decideProfileAction, identityAsideAction, idMoveAction, lockPhotoAction, photoReportMadeAction, removePhotoAction, reopenAccountAction, setTopPriceAction, takeAccountOffAction, takeCallsAgainAsAdminAction } from "./actions";
import { AdminFrame } from "../admin-frame";
import { peoplePage } from "@/lib/admin/people";
import { PEOPLE_PER_PAGE, PEOPLE_SHOW_WORDS, PEOPLE_SHOWS, personAddress, readPage, readShow } from "@/lib/admin/search-rules";
import { standingWords } from "@/lib/admin/words";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "People" };

const STATUS_LABEL: Record<string, string> = {
  pending: "Not live yet",
  approved: "Approved",
  declined: "Declined",
  suspended: "Suspended",
};

export default async function AdminPeoplePage(props: PageProps<"/admin/people">) {
  const admin = await requireAdmin();
  // What only a master may do is not drawn for a support person (plans/178-admin-for-a-support-team.md, part 3).
  const master = admin.role === "master";
  // The rules a decision can name. The person is told the rule and the sentence typed beside it (plans/46, decision 11).
  const ruleOptions = RULES.map((rule) => (
    <option key={rule.key} value={rule.key}>
      {rule.title}
    </option>
  ));
  const query = await props.searchParams;
  const notice = readNotice("/admin/people", query);
  // Everybody, hosts or not, a page at a time (plans/178-admin-for-a-support-team.md, part 1). Each line opens that
  // person's own page.
  const show = readShow(query.show);
  const page = readPage(query.page);
  const everyone = await peoplePage(show, page);
  const peopleAddress = (choice: string, toPage: number) => {
    const asked = new URLSearchParams({ ...(choice === "everyone" ? {} : { show: choice }), ...(toPage > 1 ? { page: String(toPage) } : {}) }).toString();
    return `/admin/people${asked ? `?${asked}` : ""}#everyone`;
  };

  /** A hold is not in effect while staff have the face check switched off (safety/hold.ts). */
  const holdsCount = !(await switches()).faceCheckOff;
  const [profiles, closed] = await Promise.all([
    db
      .select({ profile: schema.hostProfiles, email: schema.user.email, pausedAt: schema.user.pausedAt, lastActiveAt: schema.user.hostLastActiveAt })
      .from(schema.hostProfiles)
      .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
      .orderBy(desc(schema.hostProfiles.updatedAt)),
    db
      .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt, deletedByOwnerAt: schema.user.deletedByOwnerAt, wipedAt: schema.user.wipedAt, wipeFinishedAt: schema.user.wipeFinishedAt })
      .from(schema.user)
      .where(isNotNull(schema.user.closedAt))
      .orderBy(desc(schema.user.closedAt)),
  ]);
  // For an account its owner deleted: whether its details are removed yet, and if not, what is still open (plans/45-phone-apps/19c).
  const removal = new Map<string, RemovalState>();
  const now = new Date();
  for (const person of closed) if (person.deletedByOwnerAt) removal.set(person.id, await removalState({ ...person, deletedByOwnerAt: person.deletedByOwnerAt }, now));
  // Where a host was based before, and a move that is under way (plans/83-a-host-changes-her-country.md).
  const [countryChanges, openMoves] = await Promise.all([
    db.select({ userId: schema.hostCountryChanges.userId, fromCountry: schema.hostCountryChanges.fromCountry, at: schema.hostCountryChanges.createdAt }).from(schema.hostCountryChanges).orderBy(desc(schema.hostCountryChanges.createdAt)),
    db.select({ userId: schema.hostMoves.userId, toCountry: schema.hostMoves.toCountry }).from(schema.hostMoves).where(isNull(schema.hostMoves.endedAt)),
  ]);
  const identity = new Map<string, Awaited<ReturnType<typeof identityState>>>();
  for (const { profile } of profiles) identity.set(profile.userId, await identityState(profile.userId));
  // Checks refused because their ID is linked to another account (plans/86-one-id-one-account.md, decision 13).
  const idRefused = await refusedForStaff();
  // Sign-ins and photo requests that failed because a network did not accept our own key or permission.
  const refused = await refusedBioChecks(new Date());
  // The hosts the founder gave a higher top price than everyone's (plans/48).
  const raised = profiles.filter((p) => p.profile.topPricePer15Cents !== null);
  // The confirmed accounts of each host: what a page needs to go live, and what can be taken off a profile
  // (plans/62-stand-in-hosts.md, part 2, decision 21).
  const confirmed = profiles.length
    ? await db
        .select({ id: schema.socialAccounts.id, userId: schema.socialAccounts.userId, network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url, confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy })
        .from(schema.socialAccounts)
        .where(and(inArray(schema.socialAccounts.userId, profiles.map((p) => p.profile.userId)), isNotNull(schema.socialAccounts.confirmedAt)))
        .orderBy(schema.socialAccounts.network)
    : [];
  // The hosts with something to take away: a confirmed account, or a passed identity check.
  const proven = profiles.filter(({ profile }) => identity.get(profile.userId)?.passed || confirmed.some((account) => account.userId === profile.userId));
  // The accounts connected by people with no host profile, for their photo (plans/129-customers-connect-accounts.md).
  // An account belongs to one person, so staff must be able to take one off here too, for its real owner.
  const connectedByOthers = await db
    .select({ id: schema.socialAccounts.id, network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url, name: schema.user.name, email: schema.user.email })
    .from(schema.socialAccounts)
    .innerJoin(schema.user, eq(schema.user.id, schema.socialAccounts.userId))
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.socialAccounts.userId))
    .where(and(isNotNull(schema.socialAccounts.confirmedAt), isNull(schema.hostProfiles.userId)))
    .orderBy(schema.socialAccounts.network, schema.socialAccounts.nameKey);
  // Everyone's photo, a customer's as a host's, the removed-and-reported ones too (plans/29, plans/35). The facts only; a
  // photo itself comes from its own address.
  const photos = await photosForAdmin();
  // No person approves a page (plans/62-stand-in-hosts.md, decisions 24 and 27): a page that is not live yet goes live
  // by itself, and this says what it still waits for. Nobody compares a name with anything. The identity check is
  // not among them (plans/82-id-check-before-the-first-call.md): a page may be live before it, and the host cannot
  // accept a call until she has passed.
  const missingOf = (userId: string, paused: boolean): string[] => [
    // One confirmed account is what a page needs (decision 25; since plans/106-sign-in-only.md an account is confirmed by signing in only).
    ...(confirmed.some((account) => account.userId === userId && countsForLive(account)) ? [] : ["no Instagram, YouTube or TikTok account is confirmed automatically"]),
    ...(paused ? ["the account is paused"] : []),
    // A page is never shown after a result under 18, until its owner has passed a check (plans/82).
    ...(identity.get(userId)?.underage ? ["an identity check gave an age under 18, and none has passed since"] : []),
  ];
  // A page with nothing missing that is still not live should not exist: each step makes it live in its own database
  // step. If one ever does, staff's "Approve" is there for it, so that it is never stuck.
  const stuck = (profile: { userId: string; status: string }, paused: boolean) => profile.status === "pending" && missingOf(profile.userId, paused).length === 0;
  const hostOf = (userId: string) => profiles.find((p) => p.profile.userId === userId)?.profile;
  const shownPhotos = photos.filter((photo) => !photo.lockedAt);
  const lockedPhotos = photos.filter((photo) => photo.lockedAt);
  const button = "rounded border border-neutral-500 px-3 py-1.5";
  const primary = "rounded bg-blue-600 px-3 py-1.5 font-medium text-white";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">People</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {refused.map(({ network, count }) =>
        network === INSTAGRAM_PHOTO ? (
          // A request for a photo from Instagram.
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
            Photos from Instagram have been failing: Meta did not accept our key or our permission, {count} {count === 1 ? "time" : "times"} in the last 24
            hours. People are told to try again later; no photo is taken wrongly.
          </p>
        ) : network === YOUTUBE_PHOTO ? (
          // A request for a photo from a YouTube channel (plans/129-customers-connect-accounts.md).
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm" data-youtube-photo-failing>
            Photos from YouTube have been failing: Google did not accept our own key (`YOUTUBE_API_KEY`), {count} {count === 1 ? "time" : "times"} in the last 24
            hours. At Google, look at the key and that &quot;YouTube Data API v3&quot; is switched on for its project. People are told to try again later; no photo
            is taken wrongly.
          </p>
        ) : network === YOUTUBE_INTRO ? (
          // A question about a host's intro video (plans/136-host-intro-video.md).
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm" data-youtube-intro-failing>
            Saving an intro video has been failing: Google did not accept our own key (`YOUTUBE_API_KEY`), {count} {count === 1 ? "time" : "times"} in the last 24
            hours. At Google, look at the key and that &quot;YouTube Data API v3&quot; is switched on for its project. Hosts are told to try again later; no
            video is saved wrongly.
          </p>
        ) : network === INSTAGRAM_SIGN_IN ? (
          // A sign-in at Meta: its own words from start to end.
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
            &quot;Connect my Instagram&quot; has been failing: Meta did not accept our app&apos;s number or return address when someone signed in, {count}{" "}
            {count === 1 ? "time" : "times"} in the last 24 hours. People are told to try again later; nobody is confirmed wrongly.
          </p>
        ) : network === YOUTUBE_SIGN_IN ? (
          // A sign-in at Google for a YouTube channel (plans/104-connect-your-youtube.md).
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm" data-youtube-sign-in-failing>
            &quot;Connect my YouTube&quot; has been failing: Google did not accept our set-up when someone signed in, {count} {count === 1 ? "time" : "times"} in the
            last 24 hours. At Google, look at four things: our two keys, the permission to view a YouTube account, that &quot;YouTube Data API v3&quot; is switched on
            for our project, and that its daily allowance is not used up. People are told to try again later; nobody is confirmed wrongly. (A return address
            that is missing at Google never shows here: Google stops the person on its own page. Press the button once yourself to see.)
          </p>
        ) : (
          // A sign-in at TikTok: the line carries the network's own name.
          <p key={network} role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
            &quot;Connect my {isNetwork(network) ? NETWORKS[network].label : network}&quot; has been failing: the network did not accept our key or our permission
            when someone signed in, {count} {count === 1 ? "time" : "times"} in the last 24 hours. People are told to try again later; nobody is confirmed wrongly.
          </p>
        ),
      )}

      <h2 id="everyone" className="mt-8 scroll-mt-4 text-lg font-semibold">People ({everyone.total})</h2>
      <p className="mt-2 flex flex-wrap gap-2 text-sm" data-people-shows={show}>
        {PEOPLE_SHOWS.map((choice) => (
          <Link
            key={choice}
            href={peopleAddress(choice, 1)}
            aria-current={choice === show ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded border px-3 ${choice === show ? "border-neutral-500 font-semibold" : "border-neutral-400/60"}`}
          >
            {PEOPLE_SHOW_WORDS[choice]}
          </Link>
        ))}
      </p>
      {everyone.lines.length > 0 && (
        <ul className="mt-2 divide-y divide-neutral-300/40 text-sm" data-people-list>
          {everyone.lines.map((line) => (
            <li key={line.id} className="flex flex-wrap items-center gap-x-3 py-1.5" data-people-line={line.id}>
              <Link href={personAddress(line.id) ?? "/admin/people"} className="font-medium underline underline-offset-2">
                {line.name}
              </Link>
              <span className="opacity-70">{line.email}</span>
              {line.handle && <span className="opacity-70">@{line.handle}</span>}
              <span className="ml-auto opacity-70">{standingWords(line)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 flex flex-wrap gap-4 text-sm">
        {page > 1 && (
          <Link href={peopleAddress(show, page - 1)} className="inline-flex min-h-11 items-center underline underline-offset-2">
            Previous
          </Link>
        )}
        {page * PEOPLE_PER_PAGE < everyone.total && (
          <Link href={peopleAddress(show, page + 1)} className="inline-flex min-h-11 items-center underline underline-offset-2">
            Next
          </Link>
        )}
      </p>

      <h2 className="mt-10 text-lg font-semibold">Host profiles ({profiles.length})</h2>
      {profiles.length > 0 && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pr-3 font-medium">Host</th>
                <th className="py-2 pr-3 font-medium">Account</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {profiles.map(({ profile, email, pausedAt, lastActiveAt }) => (
                <tr key={profile.userId} className="border-b border-neutral-300/40" data-host-row={profile.handle}>
                  <td className="py-1.5 pr-3">
                    <Link href={personAddress(profile.userId) ?? "/admin/people"} className="underline underline-offset-2">
                      {profile.displayName}
                    </Link>{" "}
                    <span className="opacity-70">@{profile.handle}</span>
                  </td>
                  <td className="py-1.5 pr-3">
                    {email}
                    <span className="opacity-70">
                      , {hostCountryName(profile.country)}, {languageNames(profile.languages).join(", ") || "no languages chosen"}
                    </span>
                    {countryChanges
                      .filter((change) => change.userId === profile.userId)
                      .map((change) => (
                        <span key={change.at.toISOString()} className="block opacity-70" data-earlier-country>
                          Before: {hostCountryName(change.fromCountry)}, until <LocalTime iso={change.at.toISOString()} />
                        </span>
                      ))}
                    {openMoves
                      .filter((move) => move.userId === profile.userId)
                      .map((move) => (
                        <span key={move.toCountry} className="block opacity-70" data-move-under-way>
                          Is moving to {hostCountryName(move.toCountry)}: waiting for Stripe&apos;s check of the new payout account.
                        </span>
                      ))}
                    {/* Her last sign of life: signing in, joining a call, pressing "Collect earnings" (plans/79). */}
                    <span className="block opacity-70" data-last-active>
                      Last active: {lastActiveAt ? <LocalTime iso={lastActiveAt.toISOString()} /> : "not recorded"}
                    </span>
                  </td>
                  <td className="py-1.5 pr-3">
                    {STATUS_LABEL[profile.status] ?? profile.status}
                    {profile.hidden ? ", hidden by the host" : profile.unlisted ? ", unlisted by the host" : ""}
                    {profile.status === "approved" && !identity.get(profile.userId)?.passed && (
                      <span className="block opacity-80" data-id-not-done>
                        ID check not done yet: she cannot accept a call.
                      </span>
                    )}
                    {/* Paused for missed calls (plans/99): the second pause in a row is lifted only here. */}
                    {profile.callsPausedAt && (
                      <span className="block opacity-80" data-calls-paused={profile.callsPauseReason ?? profile.callsPauseLift ?? ""}>
                        {MISSED_CALLS_WORDS.adminLine(profile.callsPauseLift, profile.callsPauseReason)}
                      </span>
                    )}
                    {/* On hold after a second report "Someone else took my call" (plans/179, part 3). */}
                    {profile.onHoldAt && holdsCount && (
                      <span className="block opacity-80" data-on-hold>
                        On hold
                      </span>
                    )}
                    {profile.status === "pending" && (
                      <span className="block opacity-80" data-missing>
                        {stuck(profile, pausedAt !== null)
                          ? "Nothing is missing, and it is still not live. Press \"Approve\" to make it live."
                          : `Missing: ${missingOf(profile.userId, pausedAt !== null).join("; ")}. It goes live by itself when nothing is missing.`}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5">
                    <form action={decideProfileAction} className="space-y-1">
                      <input type="hidden" name="userId" value={profile.userId} />
                <input type="hidden" name="seenName" value={profile.displayName} />
                <input type="hidden" name="seenAbout" value={profile.about} />
                      {/* Whose ID an approval would stand on: shown, and sent back as shown (plans/62-stand-in-hosts.md, decision 22). */}
                      <input type="hidden" name="seenIdentity" value={identity.get(profile.userId)?.checkId ?? ""} />
                      {(profile.status === "declined" || profile.status === "suspended" || stuck(profile, pausedAt !== null)) && (
                        <p data-approve-identity>
                          {identity.get(profile.userId)?.passed
                            ? `Identity confirmed. Name on the ID: ${identity.get(profile.userId)?.verifiedName ?? "(not given)"}.`
                            : "Identity not confirmed: this profile cannot be approved until it is."}
                        </p>
                      )}
                      {/* A page that is not live yet can be suspended too: one whose last account staff took off would otherwise come back by itself (decision 27). */}
                      {(profile.status === "approved" || profile.status === "pending") && (
                        <>
                <label className="block text-sm">
                  To suspend: the rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
                        </>
                      )}
                      {(profile.status === "approved" || profile.status === "pending") && (
                        <button type="submit" name="decision" value="suspended" className="underline underline-offset-2">
                          Suspend
                        </button>
                      )}
                      {(profile.status === "declined" || profile.status === "suspended" || stuck(profile, pausedAt !== null)) && (
                        <button type="submit" name="decision" value="approved" className="ml-3 underline underline-offset-2">
                          Approve
                        </button>
                      )}
                    </form>
                    {profile.callsPausedAt && (
                      <form action={takeCallsAgainAsAdminAction} className="mt-2">
                        <input type="hidden" name="userId" value={profile.userId} />
                        <button type="submit" className="underline underline-offset-2" data-take-calls-again>
                          {MISSED_CALLS_WORDS.adminButton}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 id="stand-in" className="mt-10 text-lg font-semibold">Confirmed accounts and identity checks ({proven.length})</h2>
      {proven.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">No host has a confirmed account or a passed identity check.</p>
      ) : (
        <ul className="mt-3 space-y-3" data-stand-in-tools>
          {proven.map(({ profile, email }) => (
            <li key={profile.userId} className="rounded border border-neutral-400 p-3 text-sm" data-host={profile.handle}>
              <p className="font-medium">
                {profile.displayName} <span className="opacity-70">@{profile.handle}</span>, {email}: {STATUS_LABEL[profile.status] ?? profile.status}
              </p>
              {confirmed
                .filter((account) => account.userId === profile.userId)
                .map((account) => (
                  <form key={account.id} action={takeAccountOffAction} className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={account.id} />
                    <input type="hidden" name="nameKey" value={account.nameKey} />
                    <a href={account.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                      {isNetwork(account.network) ? NETWORKS[account.network].label : account.network} @{account.nameKey}
                    </a>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="sure" /> I am sure
                    </label>
                    <button type="submit" className={button}>
                      Take this account off this profile
                    </button>
                  </form>
                ))}
              {identity.get(profile.userId)?.passed && !master && <p className="mt-2">Identity confirmed. Name on the ID: {identity.get(profile.userId)?.verifiedName ?? "(not given)"}.</p>}
              {master && identity.get(profile.userId)?.passed && (
                <form action={identityAsideAction} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="userId" value={profile.userId} />
                  <input type="hidden" name="seenIdentity" value={identity.get(profile.userId)?.checkId ?? ""} />
                  <span>Identity confirmed. Name on the ID: {identity.get(profile.userId)?.verifiedName ?? "(not given)"}.</span>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" name="sure" /> I am sure
                  </label>
                  <button type="submit" className="rounded border border-red-600 px-3 py-1.5">
                    The ID check was done by someone else
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      <h2 id="one-id" className="mt-10 text-lg font-semibold">ID checks refused: the ID is linked to another account ({idRefused.length})</h2>
      {idRefused.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">No check is refused for its ID.</p>
      ) : (
        <ul className="mt-3 space-y-3" data-id-refused-list>
          {idRefused.map((one) => (
            <li key={one.checkId} className="rounded border border-neutral-400 p-3 text-sm" data-id-refused-person={one.person.id}>
              <p className="font-medium">
                {one.person.name}, {one.person.email}
              </p>
              <p className="mt-1">
                {one.holder === null
                  ? "Nobody holds this ID any more. The check passes by itself the next time this person opens the ID page."
                  : one.holder.deleted
                    ? `The ID is linked to a deleted account (${one.holder.id}): ${one.holder.kept && one.holder.kept in KEPT_WORDS ? KEPT_WORDS[one.holder.kept as keyof typeof KEPT_WORDS] : "kept"}.`
                    : `The ID is linked to the account of ${one.holder.name}, ${one.holder.email}${one.holder.closed ? ` (closed by ${APP_NAME})` : one.holder.paused ? " (paused)" : ""}.`}
              </p>
              {master && (
              <form action={idMoveAction} className="mt-2 flex flex-wrap items-center gap-2">
                <input type="hidden" name="checkId" value={one.checkId} />
                <input type="hidden" name="holderId" value={one.holder?.id ?? ""} />
                <label className="flex items-center gap-1">
                  <input type="checkbox" name="sure" /> I am sure
                </label>
                <button type="submit" className="rounded border border-red-600 px-3 py-1.5">
                  This ID belongs to this person: move it to them
                </button>
              </form>
              )}
            </li>
          ))}
        </ul>
      )}

      <h2 id="top-price" className="mt-10 text-lg font-semibold">A higher top price for one host ({raised.length})</h2>
      {!master ? null : profiles.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">There are no hosts yet.</p>
      ) : (
        <form action={setTopPriceAction} className="mt-3 flex flex-wrap items-end gap-3 text-sm" data-top-price-form>
          <label className="block">
            Host
            <select name="userId" required defaultValue="" className="mt-1 block max-w-full rounded border border-neutral-400 bg-transparent px-2 py-1">
              <option value="" disabled>
                Choose a host
              </option>
              {[...profiles]
                .sort((a, b) => a.profile.displayName.localeCompare(b.profile.displayName))
                .map(({ profile }) => (
                  <option key={profile.userId} value={profile.userId}>
                    {profile.displayName} @{profile.handle}: price {moneyText(hourOf(profile.pricePer15Cents), profile.priceCurrency)} per hour, top price {moneyText(hourOf(topPriceOf(profile, asPriceCurrency(profile.priceCurrency))), profile.priceCurrency)}
                  </option>
                ))}
            </select>
          </label>
          <label className="block">
            Top price per hour, in the money of that host&apos;s price (a number only)
            <input
              name="topPrice"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="for example 8000"
              className="mt-1 block w-48 rounded border border-neutral-400 bg-transparent px-2 py-1"
            />
          </label>
          <button type="submit" className={primary}>
            Save the top price
          </button>
          <button type="submit" name="takeAway" value="1" className={button}>
            Put back to every host&apos;s top price
          </button>
        </form>
      )}
      {raised.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" data-top-prices>
          {raised.map(({ profile, email }) => (
            <li key={profile.userId}>
              {profile.displayName} <span className="opacity-70">@{profile.handle}</span>, {email}: up to {moneyText(hourOf(topPriceOf(profile, asPriceCurrency(profile.priceCurrency))), profile.priceCurrency)} per hour. Their price now:{" "}
              {moneyText(hourOf(profile.pricePer15Cents), profile.priceCurrency)} per hour.
            </li>
          ))}
        </ul>
      )}

      {connectedByOthers.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Accounts connected by people who do not host ({connectedByOthers.length})</h3>
          <ul className="mt-3 space-y-2" data-connected-by-others>
            {connectedByOthers.map((account) => (
              <li key={account.id} className="rounded border border-neutral-400 p-3 text-sm">
                <form action={takeAccountOffAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="nameKey" value={account.nameKey} />
                  <span>
                    {account.name}, {account.email}:
                  </span>
                  <a href={account.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {isNetwork(account.network) ? NETWORKS[account.network].label : account.network} @{account.nameKey}
                  </a>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" name="sure" /> I am sure
                  </label>
                  <button type="submit" className={button}>
                    Take this account off this person
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 id="photos" className="mt-10 text-lg font-semibold">Photos ({shownPhotos.length})</h2>
      {shownPhotos.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">Nobody has a photo.</p>
      ) : (
        <ul className="mt-3 space-y-3" data-host-photos>
          {shownPhotos.map((photo) => (
            <li key={photo.id} className="flex flex-wrap items-center gap-4 rounded border border-neutral-400 p-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own */}
              <img src={`/host-photos/${photo.id}`} width={96} height={96} alt="" className="size-24 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {hostOf(photo.userId) ? (
                    <>
                      {hostOf(photo.userId)?.displayName} <span className="opacity-70">@{hostOf(photo.userId)?.handle}</span>
                    </>
                  ) : (
                    <>
                      {photo.name} <span className="opacity-70">(not a host)</span>
                    </>
                  )}
                </p>
                <p className="mt-1">
                  {photo.network === "upload" ? "Uploaded" : <>From {isNetwork(photo.network) ? NETWORKS[photo.network].label : photo.network} @{photo.sourceNameKey}, taken</>}{" "}
                  <LocalTime iso={photo.takenAt.toISOString()} />.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <form action={removePhotoAction}>
                    <input type="hidden" name="photoId" value={photo.id} />
                    <button type="submit" className={button}>
                      Remove
                    </button>
                  </form>
                  <form action={lockPhotoAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="photoId" value={photo.id} />
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="sure" /> I am sure
                    </label>
                    <button type="submit" className="rounded border border-red-600 px-3 py-1.5">
                      Remove and report
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {lockedPhotos.length > 0 && (
        <>
          <h3 id="photos-to-report" className="mt-6 scroll-mt-4 font-semibold">
            Removed and reported ({lockedPhotos.length}, {lockedPhotos.filter((photo) => !photo.reportMadeAt).length} with no report yet)
          </h3>
          <ul className="mt-3 space-y-3" data-locked-photos>
            {lockedPhotos.map((photo) => (
              <li key={photo.id} className="rounded border border-red-600 p-3 text-sm">
                <p>
                  The photo of {hostOf(photo.userId) ? `${hostOf(photo.userId)?.displayName} (@${hostOf(photo.userId)?.handle})` : `${photo.name} (not a host)`},{" "}
                  {photo.network === "upload" ? "uploaded" : <>from {isNetwork(photo.network) ? NETWORKS[photo.network].label : photo.network} @{photo.sourceNameKey}</>}. Removed and kept{" "}
                  <LocalTime iso={photo.lockedAt!.toISOString()} />.
                </p>
                {photo.reportMadeAt ? (
                  <p className="mt-1">
                    The report was made <LocalTime iso={photo.reportMadeAt.toISOString()} />.
                  </p>
                ) : (
                  <form action={photoReportMadeAction} className="mt-2 flex flex-wrap items-end gap-3">
                    <input type="hidden" name="photoId" value={photo.id} />
                    <label>
                      When the report was made ({admin.timeZone ?? "UTC"} time)
                      <input name="madeAt" type="datetime-local" required className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1" />
                    </label>
                    <button type="submit" className={button}>
                      I have made the report
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-10 text-lg font-semibold">Close an account</h2>
      <p className="mt-1 text-sm opacity-80">UK or Europe host: 30 days&apos; notice first (Host Agreement 17.5)</p>
      <form action={closeAccountAction} className="mt-3 flex flex-wrap items-end gap-2 text-sm">
        <label>
          The account&apos;s email address
          <input name="email" type="email" required className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
        </label>
                <label className="block text-sm">
                  The rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    <option value="own_request">At the person&apos;s own request (no rule)</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
        <button type="submit" className={button}>
          Close this account
        </button>
      </form>

      {closed.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Closed accounts ({closed.length})</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {closed.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {person.name}, {person.email}, closed <LocalTime iso={person.closedAt!.toISOString()} />
                </span>
                {person.deletedByOwnerAt ? (
                  // Deleted by the person themselves (plans/45-phone-apps/19): never opened again. The reference is the one their email names.
                  <span className="opacity-70" data-deleted-by-owner>
                    deleted by its owner, reference {person.id}. <Wiped state={removal.get(person.id)} />
                  </span>
                ) : (
                  <form action={reopenAccountAction}>
                    <input type="hidden" name="userId" value={person.id} />
                    <button type="submit" className="underline underline-offset-2">
                      Open again
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </AdminFrame>
  );
}

/**
 * Whether a deleted account's details are removed (plans/45-phone-apps/19c): "wiped on [day]"; or "not wiped yet",
 * with what is still open for the person. While something is open, their name, their address and that payment's
 * records are kept, and the rest is gone.
 */
function Wiped({ state }: { state: RemovalState | undefined }) {
  if (!state) return null;
  if (state.finishedAt) {
    return (
      <span data-wiped="finished">
        Wiped on <LocalTime iso={state.finishedAt.toISOString()} />.
      </span>
    );
  }
  return (
    <span data-wiped="open">
      Not wiped yet
      {state.startedAt ? (
        <>
          {" "}
          (the first round ran on <LocalTime iso={state.startedAt.toISOString()} />; the name, the address and what is listed here are still kept)
        </>
      ) : (
        <>
          {" "}
          (the helper takes it from <LocalTime iso={state.from.toISOString()} />)
        </>
      )}
      {state.reasons.length > 0 ? `: ${state.reasons.join("; ")}.` : "."}
    </span>
  );
}
