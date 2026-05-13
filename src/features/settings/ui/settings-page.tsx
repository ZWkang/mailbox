import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  deleteMailAccount,
  importHotmailAccounts,
  listMailAccounts,
} from "@/actions/mail";
import type { MailAccount } from "@/ipc/mail/schemas";
import { getErrorMessage } from "./errors";
import { MailAccountSettings } from "./mail-account-settings";
import { SettingsOverview } from "./settings-overview";
import { SettingsSidebar } from "./settings-sidebar";
import type {
  AccountImportDraft,
  AccountState,
  FeedbackState,
  SettingsSection,
} from "./types";

const EMPTY_IMPORT_DRAFT: AccountImportDraft = {
  delimiter: "----",
  text: "",
};

export function SettingsPage() {
  const { t } = useTranslation();
  const [selectedSection, setSelectedSection] =
    useState<SettingsSection>("general");
  const [accountState, setAccountState] = useState<AccountState>({
    status: "idle",
  });
  const [pageFeedback, setPageFeedback] = useState<FeedbackState>({
    status: "idle",
  });
  const [importFeedback, setImportFeedback] = useState<FeedbackState>({
    status: "idle",
  });
  const [importDraft, setImportDraft] =
    useState<AccountImportDraft>(EMPTY_IMPORT_DRAFT);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [deletingAccountId, setDeletingAccountId] = useState<string>();

  const loadAccounts = useCallback(async () => {
    setAccountState({ status: "loading" });
    try {
      const accounts = await listMailAccounts();
      setAccountState({ data: accounts, status: "success" });
    } catch (error) {
      setAccountState({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function importAccounts() {
    setImportFeedback({
      label: t("settings.mailAccounts.importing"),
      status: "loading",
    });
    try {
      const imported = await importHotmailAccounts(importDraft);
      setImportDialogOpen(false);
      setImportFeedback({ status: "idle" });
      setPageFeedback({
        message: t("settings.mailAccounts.imported", {
          count: imported.length,
        }),
        status: "success",
      });
      setImportDraft(EMPTY_IMPORT_DRAFT);
      await loadAccounts();
    } catch (error) {
      setImportFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  async function deleteAccount(account: MailAccount) {
    setDeletingAccountId(account.id);
    setPageFeedback({
      label: t("settings.mailAccounts.deleting"),
      status: "loading",
    });
    try {
      await deleteMailAccount({ accountId: account.id });
      setPageFeedback({
        message: t("settings.mailAccounts.deleted"),
        status: "success",
      });
      await loadAccounts();
    } catch (error) {
      setPageFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    } finally {
      setDeletingAccountId(undefined);
    }
  }

  function openImportDialog() {
    setImportFeedback({ status: "idle" });
    setPageFeedback({ status: "idle" });
    setImportDialogOpen(true);
  }

  function setImportOpen(open: boolean) {
    setImportDialogOpen(open);
    if (!open) {
      setImportFeedback({ status: "idle" });
    }
  }

  const accounts = accountState.status === "success" ? accountState.data : [];
  const mainTitleId =
    selectedSection === "general"
      ? "settings-overview-title"
      : "settings-mail-accounts-title";

  return (
    <section
      aria-label={t("settings.title")}
      className="grid h-full min-h-0 overflow-hidden bg-background md:grid-cols-[280px_minmax(0,1fr)]"
    >
      <SettingsSidebar
        onSelectSection={setSelectedSection}
        selectedSection={selectedSection}
      />
      <main
        aria-labelledby={mainTitleId}
        className="flex min-h-0 flex-col overflow-hidden bg-background"
      >
        <div
          aria-hidden="true"
          className="draglayer hidden h-16 shrink-0 group-data-[platform=darwin]/app-shell:block"
          data-settings-window-drag-region=""
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {selectedSection === "general" ? (
            <SettingsOverview
              accountCount={accounts.length}
              onOpenMailAccounts={() => setSelectedSection("mailAccounts")}
            />
          ) : (
            <MailAccountSettings
              accountState={accountState}
              accounts={accounts}
              deletingAccountId={deletingAccountId}
              importDialogOpen={importDialogOpen}
              importDraft={importDraft}
              importFeedback={importFeedback}
              onCloseImport={setImportOpen}
              onDelete={deleteAccount}
              onImport={importAccounts}
              onImportDraftChange={setImportDraft}
              onOpenImport={openImportDialog}
              pageFeedback={pageFeedback}
            />
          )}
        </div>
      </main>
    </section>
  );
}
