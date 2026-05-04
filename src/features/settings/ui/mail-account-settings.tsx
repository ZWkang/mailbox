import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { MailAccount } from "@/ipc/mail/schemas";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import { SettingsContentShell } from "./settings-overview";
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
    <SettingsContentShell
      description={t("settings.mailAccounts.description")}
      title={t("settings.mailAccounts.title")}
      titleId="settings-mail-accounts-title"
    >
      <div className="grid h-[calc(100vh-12rem)] min-h-[34rem] overflow-hidden rounded-md bg-card shadow-sm ring-1 ring-border/70 xl:grid-cols-[16rem_minmax(0,1fr)]">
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
    </SettingsContentShell>
  );
}
