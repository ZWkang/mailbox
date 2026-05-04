import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { MailAccount } from "@/ipc/mail/schemas";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import type {
  AccountFormDraft,
  AccountFormMode,
  AccountState,
  FeedbackState,
} from "./types";

export function MailAccountSettings({
  accounts,
  accountState,
  draft,
  feedback,
  form,
  formMode,
  jsonText,
  onCreate,
  onDelete,
  onJsonTextChange,
  onModeChange,
  onSelect,
  onSubmit,
  onTest,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  draft: AccountFormDraft;
  feedback: FeedbackState;
  form: UseFormReturn<AccountFormDraft>;
  formMode: AccountFormMode;
  jsonText: string;
  onCreate: () => void;
  onDelete: () => void;
  onJsonTextChange: (value: string) => void;
  onModeChange: (mode: AccountFormMode) => void;
  onSelect: (account: MailAccount) => void;
  onSubmit: (draft?: AccountFormDraft) => void;
  onTest: (draft?: AccountFormDraft) => void;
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
          selectedAccountId={draft.id}
        />
        <AccountForm
          draft={draft}
          feedback={feedback}
          form={form}
          formMode={formMode}
          jsonText={jsonText}
          onDelete={onDelete}
          onJsonTextChange={onJsonTextChange}
          onModeChange={onModeChange}
          onSubmit={onSubmit}
          onTest={onTest}
        />
      </div>
    </div>
  );
}
