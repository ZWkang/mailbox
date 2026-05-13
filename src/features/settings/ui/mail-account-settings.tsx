import { useTranslation } from "react-i18next";
import type { MailAccount } from "@/ipc/mail/schemas";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import type { AccountImportDraft, AccountState, FeedbackState } from "./types";

export function MailAccountSettings({
  accounts,
  accountState,
  feedback,
  importDraft,
  onCreate,
  onDelete,
  onImport,
  onImportDraftChange,
  onSelect,
  selectedAccountId,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  feedback: FeedbackState;
  importDraft: AccountImportDraft;
  onCreate: () => void;
  onDelete: () => void;
  onImport: () => void;
  onImportDraftChange: (draft: AccountImportDraft) => void;
  onSelect: (account: MailAccount) => void;
  selectedAccountId?: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[56rem] flex-col px-8 pt-6 pb-6 lg:px-10">
      <header className="draglayer select-none pb-8">
        <h1
          className="font-semibold text-base"
          id="settings-mail-accounts-title"
        >
          {t("settings.mailAccounts.title")}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          {t("settings.mailAccounts.description")}
        </p>
      </header>
      <div
        className="grid min-h-0 flex-1 overflow-hidden rounded-md bg-card shadow-sm ring-1 ring-border/70 xl:grid-cols-[16rem_minmax(0,1fr)]"
        data-account-workspace=""
      >
        <AccountList
          accountState={accountState}
          accounts={accounts}
          onCreate={onCreate}
          onSelect={onSelect}
          selectedAccountId={selectedAccountId}
        />
        <AccountForm
          feedback={feedback}
          importDraft={importDraft}
          onDelete={onDelete}
          onImport={onImport}
          onImportDraftChange={onImportDraftChange}
          selectedAccountId={selectedAccountId}
        />
      </div>
    </div>
  );
}
