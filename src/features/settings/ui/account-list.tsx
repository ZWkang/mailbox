import { Mail, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MailAccount } from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";
import type { AccountState } from "./types";

export function AccountList({
  accounts,
  accountState,
  deletingAccountId,
  onDelete,
  onOpenImport,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  deletingAccountId?: string;
  onDelete: (account: MailAccount) => Promise<void>;
  onOpenImport: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section className="min-h-0 rounded-md bg-card shadow-sm ring-1 ring-border/70">
      <div className="flex items-center justify-between gap-3 border-border/70 border-b px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-medium text-sm">
            {t("settings.mailAccounts.accounts")}
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">
            {t("settings.mailAccounts.accountCount", {
              count: accounts.length,
            })}
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={onOpenImport}
          size="lg"
          type="button"
        >
          <Plus className="size-4" />
          {t("settings.mailAccounts.openImport")}
        </Button>
      </div>
      <div className="min-h-0 p-2">
        {accountState.status === "loading" && (
          <p className="px-2 py-3 text-muted-foreground text-xs">
            {t("settings.mailAccounts.loading")}
          </p>
        )}
        {accountState.status === "error" && (
          <p className="px-2 py-3 text-destructive text-xs">
            {accountState.error}
          </p>
        )}
        {accountState.status === "success" && accounts.length === 0 && (
          <AccountEmptyState onOpenImport={onOpenImport} />
        )}
        {accounts.length > 0 && (
          <ul className="grid gap-1">
            {accounts.map((account) => (
              <AccountRow
                account={account}
                deleting={deletingAccountId === account.id}
                key={account.id}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function AccountEmptyState({ onOpenImport }: { onOpenImport: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="grid min-h-52 place-items-center rounded-md bg-muted/30 px-6 py-10 text-center">
      <div className="max-w-sm">
        <div className="mx-auto flex size-10 items-center justify-center rounded-md bg-background text-muted-foreground ring-1 ring-border/70">
          <Mail className="size-5" />
        </div>
        <h3 className="mt-4 font-medium text-sm">
          {t("settings.mailAccounts.empty")}
        </h3>
        <p className="mt-2 text-muted-foreground text-xs leading-5">
          {t("settings.mailAccounts.emptyDescription")}
        </p>
        <Button className="mt-4 gap-2" onClick={onOpenImport} type="button">
          <Plus className="size-4" />
          {t("settings.mailAccounts.openImport")}
        </Button>
      </div>
    </div>
  );
}

function AccountRow({
  account,
  deleting,
  onDelete,
}: {
  account: MailAccount;
  deleting: boolean;
  onDelete: (account: MailAccount) => Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <li className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-muted/45">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Mail className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium text-sm">
            {account.displayName}
          </span>
          <span className="block truncate text-muted-foreground text-xs">
            {account.emailAddress}
          </span>
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="hidden text-muted-foreground text-xs tabular-nums sm:block">
          {t(providerLabelKey(account.provider))} ·{" "}
          {t(authLabelKey(account.incomingAuth))}
        </span>
        <DeleteAccountDialog
          account={account}
          deleting={deleting}
          onDelete={onDelete}
        />
      </div>
    </li>
  );
}

function DeleteAccountDialog({
  account,
  deleting,
  onDelete,
}: {
  account: MailAccount;
  deleting: boolean;
  onDelete: (account: MailAccount) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  async function confirmDelete() {
    await onDelete(account);
    setOpen(false);
  }

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <Button
        aria-label={t("settings.mailAccounts.deleteAccountLabel", {
          email: account.emailAddress,
        })}
        className="size-9"
        disabled={deleting}
        onClick={() => setOpen(true)}
        size="icon"
        title={t("settings.mailAccounts.delete")}
        type="button"
        variant="ghost"
      >
        <Trash2 className={cn("size-4", deleting && "animate-pulse")} />
      </Button>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-9 items-center justify-center rounded-md bg-destructive/10 text-destructive">
            <TriangleAlert className="size-4" />
          </div>
          <DialogTitle>
            {t("settings.mailAccounts.deleteAccountTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("settings.mailAccounts.deleteAccountDescription", {
              email: account.emailAddress,
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button disabled={deleting} type="button" variant="outline">
              {t("settings.mailAccounts.cancel")}
            </Button>
          </DialogClose>
          <Button
            disabled={deleting}
            onClick={confirmDelete}
            type="button"
            variant="destructive"
          >
            {deleting
              ? t("settings.mailAccounts.deleting")
              : t("settings.mailAccounts.deleteAccountConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function providerLabelKey(provider: MailAccount["provider"]): string {
  return `settings.mailAccounts.providers.${provider}`;
}

function authLabelKey(auth: MailAccount["incomingAuth"]): string {
  return `settings.mailAccounts.auth.${auth}`;
}
