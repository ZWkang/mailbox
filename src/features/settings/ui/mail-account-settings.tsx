import { useTranslation } from "react-i18next";
import type { MailAccount } from "@/ipc/mail/schemas";
import { AccountImportDialog } from "./account-import-dialog";
import { AccountList } from "./account-list";
import { FeedbackBanner } from "./feedback-banner";
import type { AccountImportDraft, AccountState, FeedbackState } from "./types";

export function MailAccountSettings({
  accounts,
  accountState,
  deletingAccountId,
  importDialogOpen,
  importDraft,
  importFeedback,
  onCloseImport,
  onDelete,
  onImport,
  onImportDraftChange,
  onOpenImport,
  pageFeedback,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  deletingAccountId?: string;
  importDialogOpen: boolean;
  importDraft: AccountImportDraft;
  importFeedback: FeedbackState;
  onCloseImport: (open: boolean) => void;
  onDelete: (account: MailAccount) => Promise<void>;
  onImport: () => void;
  onImportDraftChange: (draft: AccountImportDraft) => void;
  onOpenImport: () => void;
  pageFeedback: FeedbackState;
}) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[56rem] flex-col px-8 pt-6 pb-6 lg:px-10">
      <header className="draglayer select-none pb-6">
        <div className="min-w-0 max-w-2xl">
          <h1
            className="font-semibold text-base"
            id="settings-mail-accounts-title"
          >
            {t("settings.mailAccounts.title")}
          </h1>
          <p className="mt-2 text-muted-foreground text-sm">
            {t("settings.mailAccounts.description")}
          </p>
        </div>
      </header>
      <div className="mb-3">
        <FeedbackBanner feedback={pageFeedback} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" data-account-workspace="">
        <AccountList
          accountState={accountState}
          accounts={accounts}
          deletingAccountId={deletingAccountId}
          onDelete={onDelete}
          onOpenImport={onOpenImport}
        />
      </div>
      <AccountImportDialog
        feedback={importFeedback}
        importDraft={importDraft}
        onImport={onImport}
        onImportDraftChange={onImportDraftChange}
        onOpenChange={onCloseImport}
        open={importDialogOpen}
      />
    </div>
  );
}
