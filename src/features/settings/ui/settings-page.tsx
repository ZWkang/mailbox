import { useCallback, useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  deleteMailAccount,
  listMailAccounts,
  saveMailAccount,
  testMailAccountConnection,
} from "@/actions/mail";
import type { MailAccount, SaveMailAccountInput } from "@/ipc/mail/schemas";
import {
  cloneEmptyDraft,
  getErrorMessage,
  parseJsonDraft,
  parseJsonInput,
  toDraft,
  toJsonText,
  toValidatedSaveInput,
} from "./account-form-model";
import { MailAccountSettings } from "./mail-account-settings";
import { SettingsOverview } from "./settings-overview";
import { SettingsSidebar } from "./settings-sidebar";
import type {
  AccountFormDraft,
  AccountFormMode,
  AccountState,
  FeedbackState,
  SettingsSection,
} from "./types";

export function SettingsPage() {
  const { t } = useTranslation();
  const accountForm = useForm<AccountFormDraft>({
    defaultValues: cloneEmptyDraft(),
  });
  const draft = useWatch({
    control: accountForm.control,
  }) as AccountFormDraft;
  const [selectedSection, setSelectedSection] =
    useState<SettingsSection>("general");
  const [accountState, setAccountState] = useState<AccountState>({
    status: "idle",
  });
  const [feedback, setFeedback] = useState<FeedbackState>({ status: "idle" });
  const [formMode, setFormMode] = useState<AccountFormMode>("form");
  const [jsonText, setJsonText] = useState(() => toJsonText(cloneEmptyDraft()));

  const loadAccounts = useCallback(
    async (selectedAccount?: MailAccount) => {
      setAccountState({ status: "loading" });
      try {
        const accounts = await listMailAccounts();
        setAccountState({ data: accounts, status: "success" });
        const currentDraft = accountForm.getValues();
        let nextDraft = cloneEmptyDraft();

        if (selectedAccount) {
          nextDraft = toDraft(selectedAccount);
        } else if (
          currentDraft.id &&
          accounts.some((account) => account.id === currentDraft.id)
        ) {
          nextDraft = currentDraft;
        } else if (accounts[0]) {
          nextDraft = toDraft(accounts[0]);
        }

        accountForm.reset(nextDraft);
      } catch (error) {
        setAccountState({
          error: getErrorMessage(error),
          status: "error",
        });
      }
    },
    [accountForm]
  );

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (formMode === "form") {
      setJsonText(toJsonText(draft));
    }
  }, [draft, formMode]);

  function getCurrentInput(formDraft?: AccountFormDraft): SaveMailAccountInput {
    return formMode === "json"
      ? parseJsonInput(jsonText)
      : toValidatedSaveInput(formDraft ?? accountForm.getValues());
  }

  function changeFormMode(nextMode: AccountFormMode) {
    if (nextMode === formMode) {
      return;
    }

    if (nextMode === "form") {
      try {
        accountForm.reset(parseJsonDraft(jsonText));
      } catch (error) {
        setFeedback({
          error: getErrorMessage(error),
          status: "error",
        });
        return;
      }
    } else {
      setJsonText(toJsonText(accountForm.getValues()));
    }

    setFeedback({ status: "idle" });
    setFormMode(nextMode);
  }

  async function submit(formDraft?: AccountFormDraft) {
    setFeedback({
      label: t("settings.mailAccounts.saving"),
      status: "loading",
    });
    try {
      const saved = await saveMailAccount(getCurrentInput(formDraft));
      setFeedback({
        message: t("settings.mailAccounts.saved"),
        status: "success",
      });
      await loadAccounts(saved);
    } catch (error) {
      setFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  async function testConnection(formDraft?: AccountFormDraft) {
    setFeedback({
      label: t("settings.mailAccounts.testing"),
      status: "loading",
    });
    try {
      await testMailAccountConnection(getCurrentInput(formDraft));
      setFeedback({
        message: t("settings.mailAccounts.testPassed"),
        status: "success",
      });
    } catch (error) {
      setFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  async function deleteSelectedAccount() {
    if (!draft.id) {
      return;
    }

    setFeedback({
      label: t("settings.mailAccounts.deleting"),
      status: "loading",
    });
    try {
      await deleteMailAccount({ accountId: draft.id });
      accountForm.reset(cloneEmptyDraft());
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
              draft={draft}
              feedback={feedback}
              form={accountForm}
              formMode={formMode}
              jsonText={jsonText}
              onCreate={() => {
                accountForm.reset(cloneEmptyDraft());
                setFormMode("form");
                setFeedback({ status: "idle" });
              }}
              onDelete={deleteSelectedAccount}
              onJsonTextChange={setJsonText}
              onModeChange={changeFormMode}
              onSelect={(account) => {
                accountForm.reset(toDraft(account));
                setFormMode("form");
                setFeedback({ status: "idle" });
              }}
              onSubmit={submit}
              onTest={testConnection}
            />
          )}
        </div>
      </main>
    </section>
  );
}
