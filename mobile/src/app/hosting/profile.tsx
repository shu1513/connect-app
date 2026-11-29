import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";
import type { AppChoice, AppHosting, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { applyBody, changeBody, isHosting, startOf, tickLanguage, tickWords, type ProfileForm } from "@/lib/hosting-rules";
import { useOpening } from "@/lib/opening";
import { openWebsite } from "@/lib/website";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";

/**
 * The host profile's form (plans/45-phone-apps/14-becoming-a-host.md): applying to host, and
 * changing a profile there is. One form for both; what it asks, allows and says is the server's.
 *
 * Applying asks once more before it sends, because the handle and the country cannot be changed
 * afterwards. The Host Agreement is opened on the website, in the phone's browser, and the name
 * and version the server gave go back with the tick. If the server says that the documents have
 * changed, they are read again and the tick is cleared.
 */
export default function HostProfileScreen() {
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppHosting | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState<"countries" | "languages" | null>(null);
  const newest = useRef(0);

  /** Reads what the form says and allows. `keep`: what was typed stays (after a refusal), only the tick is cleared. */
  const read = useCallback(
    async (keep = false) => {
      const mine = ++newest.current;
      const answer = await ask<AppHosting>("/api/app/hosting");
      if (mine !== newest.current) return;
      if (answer.ok && isHosting(answer.data)) {
        const fresh = answer.data;
        setPage(fresh);
        setProblem(null);
        setForm((now) => (keep && now ? { ...now, agreed: false } : startOf(fresh)));
      } else {
        setProblem(answer.ok ? UNREACHABLE : answer.message);
        if (!answer.ok && answer.code !== "unreachable") void askOpening();
      }
    },
    [askOpening],
  );

  useFocusEffect(
    useCallback(() => {
      // Coming back to this screen keeps what was typed (the website's page was only being read).
      void read(true);
    }, [read]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  if (done) {
    return (
      <Page>
        <Title>Your host profile</Title>
        <Notice>{done}</Notice>
        <Button label="Back to Hosting" onPress={back} />
      </Page>
    );
  }
  if (!page || !form) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>Your host profile</Title>
        {problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const applying = page.profile === null;
  const { form: rules, agreements, seller } = page;
  const change = (part: Partial<ProfileForm>) => setForm((now) => (now ? { ...now, ...part } : now));
  const labelOf = (choices: AppChoice[], value: string) => choices.find((one) => one.value === value)?.label ?? "";

  async function send() {
    if (sending || !form) return;
    setSending(true);
    setSaid(null);
    const answer = await ask<AppHostingDone>(`/api/app/hosting/${applying ? "apply" : "profile"}`, { body: applying ? applyBody(form, agreements) : changeBody(form) });
    if (answer.ok && typeof answer.data?.said === "string") {
      // Someone who has just applied is a host for the rest of the app from now on.
      if (applying) void askOpening();
      setDone(answer.data.said);
    } else {
      setSaid(answer.ok ? UNREACHABLE : answer.message);
      // What is allowed and which documents are current is read again; what was typed stays, the tick does not.
      await read(true);
    }
    setSending(false);
  }

  const press = () =>
    applying
      ? Alert.alert("Send for approval?", rules.forGood, [
          { text: "Not yet", style: "cancel" },
          { text: "Send for approval", onPress: () => void send() },
        ])
      : void send();

  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>Your host profile</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {applying ? <Words soft>{rules.intro}</Words> : null}

      <Field label="Display name (what people see)" value={form.displayName} onChangeText={(displayName) => change({ displayName })} maxLength={rules.name.max} />
      {applying ? null : <Words soft>{rules.name.hint}</Words>}

      {applying ? (
        <>
          <Field label="Handle (the address of your page: /h/your_handle)" value={form.handle} onChangeText={(handle) => change({ handle })} maxLength={rules.handle.max} autoCapitalize="none" autoCorrect={false} />
          <Words soft>{rules.handle.hint}</Words>
        </>
      ) : (
        <Words soft>
          Handle: @{page.profile?.handle} · Based in: {page.profile?.country}. Neither can be changed here; write to support if one is wrong.
        </Words>
      )}

      <Field label={`About you (up to ${rules.about.max} characters)`} value={form.about} onChangeText={(about) => change({ about })} maxLength={rules.about.max} multiline />

      <Card>
        <Heading>Languages you can hold a call in</Heading>
        <Words>{form.languages.length > 0 ? form.languages.map((code) => labelOf(rules.languages, code)).join(", ") : rules.languagesNone}</Words>
        <TextLink label={open === "languages" ? "Close the list" : `Choose (up to ${rules.languagesMost})`} onPress={() => setOpen(open === "languages" ? null : "languages")} />
        {open === "languages" ? rules.languages.map((one) => <Tick key={one.value} label={one.label} checked={form.languages.includes(one.value)} onChange={() => change({ languages: tickLanguage(form.languages, one.value, rules.languagesMost) })} />) : null}
      </Card>

      <Field label={rules.price.label} value={form.price} onChangeText={(price) => change({ price })} keyboardType="decimal-pad" />
      {rules.price.notes.map((note) => (
        <Words key={note}>{note}</Words>
      ))}

      {applying ? (
        <Card>
          <Heading>Where are you based?</Heading>
          <Words>{form.country ? labelOf(rules.countries, form.country) : "Choose your country"}</Words>
          <TextLink label={open === "countries" ? "Close the list" : "Choose"} onPress={() => setOpen(open === "countries" ? null : "countries")} />
          {open === "countries"
            ? rules.countries.map((one) => (
                <Tick
                  key={one.value}
                  label={one.label}
                  checked={form.country === one.value}
                  onChange={() => {
                    change({ country: one.value });
                    setOpen(null);
                  }}
                />
              ))
            : null}
          <Words soft>{rules.countryHint}</Words>
        </Card>
      ) : null}

      <Card>
        <Words>{seller.question}</Words>
        {seller.choices.map((choice) => (
          <Tick key={choice.value} label={choice.label} checked={form.sellerKind === choice.value} onChange={() => change({ sellerKind: choice.value })} />
        ))}
        <Words soft>{seller.hint}</Words>
      </Card>

      {applying ? (
        <Card>
          {agreements.map((one) => (
            <TextLink key={one.name} label={`Read the ${one.title}`} onPress={() => void openWebsite(one.href)} />
          ))}
          <Tick label={tickWords(rules.tick, agreements)} checked={form.agreed} onChange={(agreed) => change({ agreed })} />
        </Card>
      ) : null}

      <Button label={applying ? "Send for approval" : "Save profile"} busy={sending} disabled={Boolean(page.paused)} onPress={press} />
    </Page>
  );
}
