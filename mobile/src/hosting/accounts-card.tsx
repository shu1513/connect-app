import { router } from "expo-router";
import type { AppHostingAccounts } from "../../../src/lib/app-door/types";
import { useWords } from "@/lib/language";
import { Button, Card, Heading, Words } from "@/ui/pieces";

/**
 * "My social media accounts" on the Hosting screen: her accounts by name, and the way to their own screen.
 *
 * The title and the names are the server's. The three small sentences the app says by itself ("None yet.", and the
 * button's two readings) are in the reader's language (plans/171, piece 3e): they are asked for here, in a part of
 * its own, so that the Hosting screen around it needs to know nothing about them.
 */
export function AccountsCard({ accounts }: { accounts: AppHostingAccounts }) {
  const said = useWords("accounts");
  return (
    <Card>
      <Heading>{accounts.title}</Heading>
      {accounts.list.length > 0 ? accounts.list.map((one) => <Words key={one.id}>{one.name}</Words>) : <Words soft>{said.noneYet}</Words>}
      <Button label={accounts.list.length > 0 ? said.myAccounts : said.howToConnect} kind="plain" onPress={() => router.push("/hosting/accounts")} />
    </Card>
  );
}
