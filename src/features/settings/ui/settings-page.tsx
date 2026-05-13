import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  deleteMailAccount,
  importHotmailAccounts,
  listMailAccounts,
} from "@/actions/mail";
import type { MailAccount } from "@/ipc/mail/schemas";
import { getErrorMessage } from "./account-form-model";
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
  const [feedback, setFeedback] = useState<FeedbackState>({ status: "idle" });
  const [importDraft, setImportDraft] =
    useState<AccountImportDraft>(EMPTY_IMPORT_DRAFT);
  const [selectedAccountId, setSelectedAccountId] = useState<string>();

  const loadAccounts = useCallback(async (selectedAccount?: MailAccount) => {
    setAccountState({ status: "loading" });
    try {
      const accounts = await listMailAccounts();
      setAccountState({ data: accounts, status: "success" });
      setSelectedAccountId((current) => {
        if (
          selectedAccount &&
          accounts.some((account) => account.id === selectedAccount.id)
        ) {
          return selectedAccount.id;
        }

        if (current && accounts.some((account) => account.id === current)) {
          return current;
        }

        return accounts[0]?.id;
      });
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
    setFeedback({
      label: t("settings.mailAccounts.importing"),
      status: "loading",
    });
    try {
      const imported = await importHotmailAccounts(importDraft);
      const selected = imported.at(-1);
      setFeedback({
        message: t("settings.mailAccounts.imported", {
          count: imported.length,
        }),
        status: "success",
      });
      setImportDraft((current) => ({ ...current, text: "" }));
      await loadAccounts(selected);
    } catch (error) {
      setFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  async function deleteSelectedAccount() {
    if (!selectedAccountId) {
      return;
    }

    setFeedback({
      label: t("settings.mailAccounts.deleting"),
      status: "loading",
    });
    try {
      await deleteMailAccount({ accountId: selectedAccountId });
      setFeedback({
        message: t("settings.mailAccounts.deleted"),
        status: "success",
      });
      await loadAccounts();
    } catch (error) {
      setFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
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
              feedback={feedback}
              importDraft={importDraft}
              onCreate={() => {
                setImportDraft(EMPTY_IMPORT_DRAFT);
                setFeedback({ status: "idle" });
              }}
              onDelete={deleteSelectedAccount}
              onImport={importAccounts}
              onImportDraftChange={setImportDraft}
              onSelect={(account) => {
                setSelectedAccountId(account.id);
                setFeedback({ status: "idle" });
              }}
              selectedAccountId={selectedAccountId}
            />
          )}
        </div>
      </main>
    </section>
  );
}
