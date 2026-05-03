import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  FileJson,
  Inbox,
  Mail,
  MonitorCog,
  Plug,
  Send,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Trash2,
  UserRound,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  type Control,
  type UseFormReturn,
  useForm,
  useWatch,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  deleteMailAccount,
  listMailAccounts,
  saveMailAccount,
  testMailAccountConnection,
} from "@/actions/mail";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  type MailAccount,
  type SaveMailAccountInput,
  saveMailAccountInputSchema,
} from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";

interface AccountFormDraft {
  displayName: string;
  emailAddress: string;
  id?: string;
  imap: ConnectionDraft;
  smtp: ConnectionDraft;
}

interface ConnectionDraft {
  host: string;
  password: string;
  port: string;
  secure: boolean;
  username: string;
}

type AccountState =
  | { status: "idle" }
  | { status: "loading" }
  | { data: MailAccount[]; status: "success" }
  | { error: string; status: "error" };

type FeedbackState =
  | { status: "idle" }
  | { label: string; status: "loading" }
  | { message: string; status: "success" }
  | { error: string; status: "error" };

type SettingsSection = "general" | "mailAccounts";
type AccountFormMode = "form" | "json";
type ConnectionName = "imap" | "smtp";
type AccountTextFieldName =
  | "displayName"
  | "emailAddress"
  | "imap.host"
  | "imap.password"
  | "imap.port"
  | "imap.username"
  | "smtp.host"
  | "smtp.password"
  | "smtp.port"
  | "smtp.username";
type AccountSecureFieldName = "imap.secure" | "smtp.secure";

const EMPTY_DRAFT: AccountFormDraft = {
  displayName: "",
  emailAddress: "",
  imap: {
    host: "",
    password: "",
    port: "993",
    secure: true,
    username: "",
  },
  smtp: {
    host: "",
    password: "",
    port: "465",
    secure: true,
    username: "",
  },
};

const jsonDraftConnectionSchema = z.object({
  host: z.string(),
  password: z.string().optional(),
  port: z.union([z.number().int(), z.string()]),
  secure: z.boolean(),
  username: z.string(),
});

const jsonDraftSchema = z.object({
  displayName: z.string(),
  emailAddress: z.string(),
  id: z.string().optional(),
  imap: jsonDraftConnectionSchema,
  smtp: jsonDraftConnectionSchema,
});

function cloneEmptyDraft(): AccountFormDraft {
  return {
    ...EMPTY_DRAFT,
    imap: { ...EMPTY_DRAFT.imap },
    smtp: { ...EMPTY_DRAFT.smtp },
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toDraft(account: MailAccount): AccountFormDraft {
  return {
    displayName: account.displayName,
    emailAddress: account.emailAddress,
    id: account.id,
    imap: {
      host: account.imap.host,
      password: "",
      port: String(account.imap.port),
      secure: account.imap.secure,
      username: account.imap.username,
    },
    smtp: {
      host: account.smtp.host,
      password: "",
      port: String(account.smtp.port),
      secure: account.smtp.secure,
      username: account.smtp.username,
    },
  };
}

function toSaveInput(draft: AccountFormDraft): SaveMailAccountInput {
  return {
    displayName: draft.displayName.trim(),
    emailAddress: draft.emailAddress.trim(),
    id: draft.id,
    imap: {
      host: draft.imap.host.trim(),
      password: draft.imap.password.trim() || undefined,
      port: Number.parseInt(draft.imap.port, 10),
      secure: draft.imap.secure,
      username: draft.imap.username.trim(),
    },
    smtp: {
      host: draft.smtp.host.trim(),
      password: draft.smtp.password.trim() || undefined,
      port: Number.parseInt(draft.smtp.port, 10),
      secure: draft.smtp.secure,
      username: draft.smtp.username.trim(),
    },
  };
}

function toJsonText(draft: AccountFormDraft): string {
  return JSON.stringify(toSaveInput(draft), null, 2);
}

function parseJsonInput(value: string): SaveMailAccountInput {
  return saveMailAccountInputSchema.parse(JSON.parse(value));
}

function parseJsonDraft(value: string): AccountFormDraft {
  const parsed = jsonDraftSchema.parse(JSON.parse(value));

  return {
    displayName: parsed.displayName,
    emailAddress: parsed.emailAddress,
    id: parsed.id,
    imap: {
      host: parsed.imap.host,
      password: parsed.imap.password ?? "",
      port: String(parsed.imap.port),
      secure: parsed.imap.secure,
      username: parsed.imap.username,
    },
    smtp: {
      host: parsed.smtp.host,
      password: parsed.smtp.password ?? "",
      port: String(parsed.smtp.port),
      secure: parsed.smtp.secure,
      username: parsed.smtp.username,
    },
  };
}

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
      : toSaveInput(formDraft ?? accountForm.getValues());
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
        className="min-h-0 overflow-y-auto bg-background"
      >
        <div
          aria-hidden="true"
          className="draglayer hidden h-16 group-data-[platform=darwin]/app-shell:block"
          data-settings-window-drag-region=""
        />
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
      </main>
    </section>
  );
}

function SettingsSidebar({
  onSelectSection,
  selectedSection,
}: {
  onSelectSection: (section: SettingsSection) => void;
  selectedSection: SettingsSection;
}) {
  const { t } = useTranslation();

  return (
    <aside
      aria-label={t("settings.title")}
      className="flex min-h-0 flex-col border-b bg-sidebar/70 md:border-r md:border-b-0"
    >
      <div className="draglayer hidden h-14 shrink-0 group-data-[platform=darwin]/app-shell:block" />
      <div className="px-3 pt-3 pb-2 group-data-[platform=darwin]/app-shell:pt-0">
        <Button
          asChild
          className="h-9 w-full justify-start gap-2 px-2 text-muted-foreground text-xs hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
          size="sm"
          variant="ghost"
        >
          <Link
            aria-label={t("settings.backToApp")}
            title={t("settings.backToApp")}
            to="/"
          >
            <ArrowLeft className="size-3.5 text-muted-foreground" />
            <span className="min-w-0 truncate">{t("settings.backToApp")}</span>
          </Link>
        </Button>
      </div>
      <nav aria-label={t("settings.title")} className="px-3">
        <SettingsSidebarButton
          icon={<SettingsIcon className="size-4" />}
          isSelected={selectedSection === "general"}
          label={t("settings.general.title")}
          onClick={() => onSelectSection("general")}
        />
        <SettingsSidebarButton
          icon={<Mail className="size-4" />}
          isSelected={selectedSection === "mailAccounts"}
          label={t("settings.mailAccounts.title")}
          onClick={() => onSelectSection("mailAccounts")}
        />
      </nav>
    </aside>
  );
}

function SettingsSidebarButton({
  icon,
  isSelected,
  label,
  onClick,
}: {
  icon: ReactNode;
  isSelected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "mb-1 flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-left text-sidebar-foreground text-sm transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
          : "hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span className="min-w-0 truncate font-medium">{label}</span>
    </button>
  );
}

function SettingsOverview({
  accountCount,
  onOpenMailAccounts,
}: {
  accountCount: number;
  onOpenMailAccounts: () => void;
}) {
  const { t } = useTranslation();

  return (
    <SettingsContentShell
      description={t("settings.general.description")}
      title={t("settings.general.title")}
      titleId="settings-overview-title"
    >
      <SettingsBlock title={t("settings.general.mailSection")}>
        <SettingsRow
          action={
            <Button onClick={onOpenMailAccounts} size="sm" type="button">
              {t("settings.general.manage")}
            </Button>
          }
          description={t("settings.mailAccounts.description")}
          icon={<Mail className="size-4" />}
          title={t("settings.mailAccounts.title")}
          value={t("settings.mailAccounts.accountCount", {
            count: accountCount,
          })}
        />
        <SettingsRow
          description={t("settings.general.protocolDescription")}
          icon={<Inbox className="size-4" />}
          title={t("settings.general.protocol")}
          value="IMAP + SMTP"
        />
        <SettingsRow
          description={t("settings.general.localStoreDescription")}
          icon={<MonitorCog className="size-4" />}
          title={t("settings.general.localStore")}
          value={t("settings.general.localStoreValue")}
        />
      </SettingsBlock>
    </SettingsContentShell>
  );
}

function SettingsContentShell({
  children,
  description,
  title,
  titleId,
}: {
  children: ReactNode;
  description: string;
  title: string;
  titleId: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[56rem] px-8 pt-6 pb-16 lg:px-10">
      <header className="draglayer select-none pb-8">
        <h1 className="font-semibold text-base" id={titleId}>
          {title}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">{description}</p>
      </header>
      <div className="grid gap-8">{children}</div>
    </div>
  );
}

function SettingsBlock({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section>
      <h2 className="mb-4 font-semibold text-sm">{title}</h2>
      <div className="overflow-hidden rounded-md bg-card shadow-sm ring-1 ring-border/70">
        {children}
      </div>
    </section>
  );
}

function SettingsRow({
  action,
  description,
  icon,
  title,
  value,
}: {
  action?: ReactNode;
  description: string;
  icon: ReactNode;
  title: string;
  value?: ReactNode;
}) {
  return (
    <div className="grid min-h-20 gap-3 border-border/70 border-b px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="font-medium text-sm">{title}</h3>
          <p className="mt-1 text-muted-foreground text-xs leading-5">
            {description}
          </p>
        </div>
      </div>
      {(action || value) && (
        <div className="flex items-center justify-end gap-3 text-muted-foreground text-sm">
          {value && <span>{value}</span>}
          {action}
        </div>
      )}
    </div>
  );
}

function MailAccountSettings({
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
      <div className="grid gap-5 xl:grid-cols-[15rem_minmax(0,1fr)]">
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

function AccountList({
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
    <section className="h-fit rounded-md bg-card p-4 shadow-sm ring-1 ring-border/70">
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
        <Button onClick={onCreate} size="sm" type="button" variant="outline">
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
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
              selectedAccountId === account.id
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "hover:bg-sidebar-accent/70"
            )}
            key={account.id}
            onClick={() => onSelect(account)}
            type="button"
          >
            <span className="size-2 shrink-0 rounded-full bg-success" />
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

function AccountForm({
  draft,
  feedback,
  form,
  formMode,
  jsonText,
  onDelete,
  onJsonTextChange,
  onModeChange,
  onSubmit,
  onTest,
}: {
  draft: AccountFormDraft;
  feedback: FeedbackState;
  form: UseFormReturn<AccountFormDraft>;
  formMode: AccountFormMode;
  jsonText: string;
  onDelete: () => void;
  onJsonTextChange: (value: string) => void;
  onModeChange: (mode: AccountFormMode) => void;
  onSubmit: (draft?: AccountFormDraft) => void;
  onTest: (draft?: AccountFormDraft) => void;
}) {
  const { t } = useTranslation();
  const busy = feedback.status === "loading";
  const isExistingAccount = Boolean(draft.id);
  const passwordPlaceholder = isExistingAccount
    ? t("settings.mailAccounts.passwordPlaceholderSaved")
    : t("settings.mailAccounts.passwordPlaceholderNew");

  const submit =
    formMode === "form"
      ? form.handleSubmit(onSubmit)
      : (event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit();
        };

  function testConnection() {
    if (formMode === "form") {
      form.handleSubmit(onTest)();
      return;
    }

    onTest();
  }

  return (
    <Form {...form}>
      <form className="min-w-0" onSubmit={submit}>
        <div className="pb-4">
          <div className="max-w-3xl">
            <p className="font-medium text-sm">
              {isExistingAccount
                ? t("settings.mailAccounts.editAccount")
                : t("settings.mailAccounts.addAccount")}
            </p>
            <p className="mt-1 text-muted-foreground text-xs">
              {t("settings.mailAccounts.registrationDescription")}
            </p>
          </div>
          <div className="mt-3 inline-flex rounded-md bg-muted p-1">
            <ModeButton
              icon={<SlidersHorizontal className="size-3.5" />}
              isSelected={formMode === "form"}
              label={t("settings.mailAccounts.formMode")}
              onClick={() => onModeChange("form")}
            />
            <ModeButton
              icon={<FileJson className="size-3.5" />}
              isSelected={formMode === "json"}
              label={t("settings.mailAccounts.jsonMode")}
              onClick={() => onModeChange("json")}
            />
          </div>
          <div className="mt-4 hidden max-w-3xl gap-2 xl:grid xl:grid-cols-3">
            <SetupStepSummary
              description={t("settings.mailAccounts.identityStepDescription")}
              icon={<UserRound className="size-3.5" />}
              step="1"
              title={t("settings.mailAccounts.identity")}
            />
            <SetupStepSummary
              description={t("settings.mailAccounts.imapDescription")}
              icon={<Inbox className="size-3.5" />}
              step="2"
              title={t("settings.mailAccounts.imap")}
            />
            <SetupStepSummary
              description={t("settings.mailAccounts.smtpDescription")}
              icon={<Send className="size-3.5" />}
              step="3"
              title={t("settings.mailAccounts.smtp")}
            />
          </div>
        </div>
        <div className="grid max-w-3xl gap-4">
          {formMode === "form" ? (
            <>
              <SetupSection
                description={t("settings.mailAccounts.identityStepDescription")}
                icon={<UserRound className="size-4" />}
                step="1"
                title={t("settings.mailAccounts.identity")}
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <TextField
                    control={form.control}
                    label={t("settings.mailAccounts.displayName")}
                    name="displayName"
                  />
                  <TextField
                    control={form.control}
                    label={t("settings.mailAccounts.emailAddress")}
                    name="emailAddress"
                    type="email"
                  />
                </div>
              </SetupSection>
              <div className="grid gap-4 2xl:grid-cols-2">
                <ConnectionSection
                  control={form.control}
                  description={t("settings.mailAccounts.imapDescription")}
                  icon={<Inbox className="size-4" />}
                  name="imap"
                  passwordPlaceholder={passwordPlaceholder}
                  step="2"
                  title={t("settings.mailAccounts.imap")}
                />
                <ConnectionSection
                  control={form.control}
                  description={t("settings.mailAccounts.smtpDescription")}
                  icon={<Send className="size-4" />}
                  name="smtp"
                  passwordPlaceholder={passwordPlaceholder}
                  step="3"
                  title={t("settings.mailAccounts.smtp")}
                />
              </div>
            </>
          ) : (
            <JsonAccountEditor onChange={onJsonTextChange} value={jsonText} />
          )}
          <FeedbackBanner feedback={feedback} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            className="gap-2"
            disabled={busy}
            onClick={testConnection}
            type="button"
            variant="outline"
          >
            <Plug className="size-4" />
            {t("settings.mailAccounts.test")}
          </Button>
          <Button className="gap-2" disabled={busy} type="submit">
            <CheckCircle2 className="size-4" />
            {t("settings.mailAccounts.save")}
          </Button>
          {draft.id && (
            <Button
              className="ml-auto gap-2"
              disabled={busy}
              onClick={onDelete}
              type="button"
              variant="outline"
            >
              <Trash2 className="size-4" />
              {t("settings.mailAccounts.delete")}
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}

function ModeButton({
  icon,
  isSelected,
  label,
  onClick,
}: {
  icon: ReactNode;
  isSelected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "flex h-8 min-w-24 items-center justify-center gap-1.5 rounded-sm px-2 font-medium text-xs transition-colors",
        isSelected
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function JsonAccountEditor({
  onChange,
  value,
}: {
  onChange: (value: string) => void;
  value: string;
}) {
  const { t } = useTranslation();

  return (
    <section className="grid gap-3 rounded-md bg-card p-4 shadow-sm ring-1 ring-border/70">
      <div className="flex gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <FileJson className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="font-medium text-sm">
            {t("settings.mailAccounts.jsonMode")}
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">
            {t("settings.mailAccounts.jsonDescription")}
          </p>
        </div>
      </div>
      <Textarea
        aria-label={t("settings.mailAccounts.jsonMode")}
        className="min-h-80 resize-y bg-background p-3 font-mono text-xs leading-5"
        onChange={(event) => onChange(event.currentTarget.value)}
        spellCheck={false}
        value={value}
      />
    </section>
  );
}

function SetupStepSummary({
  description,
  icon,
  step,
  title,
}: {
  description: string;
  icon: ReactNode;
  step: string;
  title: string;
}) {
  return (
    <div className="flex min-h-16 gap-2 rounded-md bg-muted p-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-background text-muted-foreground text-xs ring-1 ring-border/70">
        {step}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 font-medium text-xs">
          {icon}
          <span className="truncate">{title}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-[0.68rem] text-muted-foreground leading-snug">
          {description}
        </p>
      </div>
    </div>
  );
}

function SetupSection({
  children,
  description,
  icon,
  step,
  title,
}: {
  children: ReactNode;
  description: string;
  icon: ReactNode;
  step: string;
  title: string;
}) {
  return (
    <section className="grid gap-3 rounded-md bg-card p-4 shadow-sm ring-1 ring-border/70">
      <div className="flex gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[0.625rem] text-muted-foreground tabular-nums">
              {step}
            </span>
            <h2 className="font-medium text-sm">{title}</h2>
          </div>
          <p className="mt-1 text-muted-foreground text-xs">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function ConnectionSection({
  control,
  description,
  icon,
  name,
  passwordPlaceholder,
  step,
  title,
}: {
  control: Control<AccountFormDraft>;
  description: string;
  icon: ReactNode;
  name: ConnectionName;
  passwordPlaceholder: string;
  step: string;
  title: string;
}) {
  const { t } = useTranslation();

  return (
    <SetupSection
      description={description}
      icon={icon}
      step={step}
      title={title}
    >
      <TextField
        control={control}
        label={t("settings.mailAccounts.host")}
        name={connectionTextFieldName(name, "host")}
      />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_7rem]">
        <TextField
          control={control}
          label={t("settings.mailAccounts.username")}
          name={connectionTextFieldName(name, "username")}
        />
        <TextField
          control={control}
          label={t("settings.mailAccounts.port")}
          name={connectionTextFieldName(name, "port")}
          type="number"
        />
      </div>
      <TextField
        control={control}
        label={t("settings.mailAccounts.password")}
        name={connectionTextFieldName(name, "password")}
        placeholder={passwordPlaceholder}
        type="password"
      />
      <SecureField
        control={control}
        label={t("settings.mailAccounts.secure")}
        name={connectionSecureFieldName(name)}
      />
    </SetupSection>
  );
}

function connectionTextFieldName(
  connectionName: ConnectionName,
  fieldName: "host" | "password" | "port" | "username"
): AccountTextFieldName {
  return `${connectionName}.${fieldName}` as AccountTextFieldName;
}

function connectionSecureFieldName(
  connectionName: ConnectionName
): AccountSecureFieldName {
  return `${connectionName}.secure` as AccountSecureFieldName;
}

function TextField({
  control,
  label,
  name,
  placeholder,
  type = "text",
}: {
  control: Control<AccountFormDraft>;
  label: string;
  name: AccountTextFieldName;
  placeholder?: string;
  type?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              className="h-9 bg-background px-3 text-sm"
              placeholder={placeholder}
              type={type}
              {...field}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function SecureField({
  control,
  label,
  name,
}: {
  control: Control<AccountFormDraft>;
  label: string;
  name: AccountSecureFieldName;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex min-h-10 flex-row items-center gap-2">
          <FormControl>
            <Checkbox
              checked={Boolean(field.value)}
              name={field.name}
              onBlur={field.onBlur}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              ref={field.ref}
            />
          </FormControl>
          <FormLabel className="font-normal">{label}</FormLabel>
        </FormItem>
      )}
    />
  );
}

function FeedbackBanner({ feedback }: { feedback: FeedbackState }) {
  if (feedback.status === "idle") {
    return null;
  }

  if (feedback.status === "loading") {
    return (
      <div className="rounded-md bg-muted px-3 py-2 text-muted-foreground text-xs">
        {feedback.label}
      </div>
    );
  }

  if (feedback.status === "error") {
    return (
      <div className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-xs">
        {feedback.error}
      </div>
    );
  }

  return (
    <div className="rounded-md bg-success/10 px-3 py-2 text-success text-xs">
      {feedback.message}
    </div>
  );
}
