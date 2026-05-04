import { Mail, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailAccount } from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";
import type { AccountState } from "./types";

export function AccountList({
  accounts,
  accountState,
  onCreate,
  onSelect,
  selectedAccountId,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  onCreate: () => void;
  onSelect: (account: MailAccount) => void;
  selectedAccountId?: string;
}) {
  const { t } = useTranslation();

  return (
    <section className="min-h-0 overflow-y-auto border-border/70 border-b bg-muted/30 p-3 xl:border-r xl:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-medium text-xs">
            {t("settings.mailAccounts.accounts")}
          </h2>
          <p className="mt-0.5 text-[0.68rem] text-muted-foreground">
            {t("settings.mailAccounts.accountCount", {
              count: accounts.length,
            })}
          </p>
        </div>
        <Button
          className="gap-1.5"
          onClick={onCreate}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus className="size-3" />
          {t("settings.mailAccounts.newAccount")}
        </Button>
      </div>
      <div className="mt-3 space-y-1">
        {accountState.status === "loading" && (
          <p className="text-muted-foreground text-xs">
            {t("settings.mailAccounts.loading")}
          </p>
        )}
        {accountState.status === "error" && (
          <p className="text-destructive text-xs">{accountState.error}</p>
        )}
        {accountState.status === "success" && accounts.length === 0 && (
          <p className="text-muted-foreground text-xs">
            {t("settings.mailAccounts.empty")}
          </p>
        )}
        {accounts.map((account) => (
          <button
            aria-current={selectedAccountId === account.id ? "true" : undefined}
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
              selectedAccountId === account.id
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
            )}
            key={account.id}
            onClick={() => onSelect(account)}
            type="button"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Mail className="size-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium text-xs">
                {account.displayName}
              </span>
              <span className="block truncate text-[0.68rem] text-muted-foreground">
                {account.emailAddress}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
