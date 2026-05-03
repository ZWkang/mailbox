import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Inbox,
  Mail,
  Plug,
  Send,
  Settings as SettingsIcon,
  Trash2,
  UserRound,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  deleteMailAccount,
  listMailAccounts,
  saveMailAccount,
  testMailAccountConnection,
} from "@/actions/mail";
import { Button } from "@/components/ui/button";
import type { MailAccount, SaveMailAccountInput } from "@/ipc/mail/schemas";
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

export function SettingsPage() {
  const { t } = useTranslation();
  const [selectedSection, setSelectedSection] =
    useState<SettingsSection>("mailAccounts");
  const [accountState, setAccountState] = useState<AccountState>({
    status: "idle",
  });
  const [draft, setDraft] = useState<AccountFormDraft>(() => cloneEmptyDraft());
  const [feedback, setFeedback] = useState<FeedbackState>({ status: "idle" });

  const loadAccounts = useCallback(async () => {
    setAccountState({ status: "loading" });
    try {
      const accounts = await listMailAccounts();
      setAccountState({ data: accounts, status: "success" });
      setDraft((current) => {
        if (
          current.id &&
          accounts.some((account) => account.id === current.id)
        ) {
          return current;
        }

        return accounts[0] ? toDraft(accounts[0]) : cloneEmptyDraft();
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback({
      label: t("settings.mailAccounts.saving"),
      status: "loading",
    });
    try {
      const saved = await saveMailAccount(toSaveInput(draft));
      setFeedback({
        message: t("settings.mailAccounts.saved"),
        status: "success",
      });
      await loadAccounts();
      setDraft(toDraft(saved));
    } catch (error) {
      setFeedback({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  async function testConnection() {
    setFeedback({
      label: t("settings.mailAccounts.testing"),
      status: "loading",
    });
    try {
      await testMailAccountConnection(toSaveInput(draft));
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
      setDraft(cloneEmptyDraft());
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
      className="grid h-full min-h-0 overflow-hidden bg-background md:grid-cols-[240px_minmax(0,1fr)]"
    >
      <SettingsSidebar
        onSelectSection={setSelectedSection}
        selectedSection={selectedSection}
      />
      <main
        aria-labelledby={mainTitleId}
        className="min-h-0 overflow-y-auto bg-background"
      >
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
            onCreate={() => {
              setDraft(cloneEmptyDraft());
              setFeedback({ status: "idle" });
            }}
            onDelete={deleteSelectedAccount}
            onDraftChange={setDraft}
            onSelect={(account) => {
              setDraft(toDraft(account));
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
      className="min-h-0 border-b bg-sidebar/80 md:border-r md:border-b-0"
    >
      <div className="draglayer border-b px-3 py-2">
        <div className="no-drag group-data-[platform=darwin]/app-shell:pl-[76px]">
          <Button
            asChild
            className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
            size="sm"
            variant="ghost"
          >
            <Link
              aria-label={t("settings.backToApp")}
              title={t("settings.backToApp")}
              to="/"
            >
              <ArrowLeft className="size-3.5 text-muted-foreground" />
              <span className="min-w-0 truncate">
                {t("settings.backToApp")}
              </span>
            </Link>
          </Button>
        </div>
      </div>
      <nav aria-label={t("settings.title")} className="px-3 py-3">
        <SettingsSidebarButton
          icon={<SettingsIcon className="size-3.5 text-muted-foreground" />}
          isSelected={selectedSection === "general"}
          label={t("settings.title")}
          onClick={() => onSelectSection("general")}
        />
        <SettingsSidebarButton
          icon={<Mail className="size-3.5 text-muted-foreground" />}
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
        "mb-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sidebar-foreground text-xs transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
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
    <div className="min-h-0">
      <div className="border-b px-5 py-4">
        <h1 className="font-semibold text-sm" id="settings-overview-title">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-muted-foreground text-xs">
          {t("settings.description")}
        </p>
      </div>
      <div className="grid max-w-3xl gap-3 px-5 py-4">
        <button
          className="grid gap-3 rounded-md bg-card p-4 text-left shadow-sm ring-1 ring-border/70 transition-shadow hover:shadow-md"
          onClick={onOpenMailAccounts}
          type="button"
        >
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
              <Mail className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-medium text-sm">
                {t("settings.mailAccounts.title")}
              </h2>
              <p className="mt-1 text-muted-foreground text-xs">
                {t("settings.mailAccounts.description")}
              </p>
            </div>
            <span className="rounded-md bg-muted px-2 py-1 text-muted-foreground text-xs tabular-nums">
              {t("settings.mailAccounts.accountCount", {
                count: accountCount,
              })}
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}

function MailAccountSettings({
  accounts,
  accountState,
  draft,
  feedback,
  onCreate,
  onDelete,
  onDraftChange,
  onSelect,
  onSubmit,
  onTest,
}: {
  accounts: MailAccount[];
  accountState: AccountState;
  draft: AccountFormDraft;
  feedback: FeedbackState;
  onCreate: () => void;
  onDelete: () => void;
  onDraftChange: (draft: AccountFormDraft) => void;
  onSelect: (account: MailAccount) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onTest: () => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="border-b px-5 py-4">
        <h1 className="font-semibold text-sm" id="settings-mail-accounts-title">
          {t("settings.mailAccounts.title")}
        </h1>
        <p className="mt-1 text-muted-foreground text-xs">
          {t("settings.mailAccounts.description")}
        </p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[260px_minmax(0,1fr)]">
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
          onDelete={onDelete}
          onDraftChange={onDraftChange}
          onSubmit={onSubmit}
          onTest={onTest}
        />
      </div>
    </>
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
    <section className="border-b px-4 py-4 lg:min-h-[calc(100vh-56px)] lg:border-r lg:border-b-0">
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
  onDelete,
  onDraftChange,
  onSubmit,
  onTest,
}: {
  draft: AccountFormDraft;
  feedback: FeedbackState;
  onDelete: () => void;
  onDraftChange: (draft: AccountFormDraft) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onTest: () => void;
}) {
  const { t } = useTranslation();
  const busy = feedback.status === "loading";
  const isExistingAccount = Boolean(draft.id);
  const passwordPlaceholder = isExistingAccount
    ? t("settings.mailAccounts.passwordPlaceholderSaved")
    : t("settings.mailAccounts.passwordPlaceholderNew");

  return (
    <form className="min-w-0" onSubmit={onSubmit}>
      <div className="border-b px-5 py-4">
        <div className="max-w-4xl">
          <p className="font-medium text-sm">
            {isExistingAccount
              ? t("settings.mailAccounts.editAccount")
              : t("settings.mailAccounts.addAccount")}
          </p>
          <p className="mt-1 text-muted-foreground text-xs">
            {t("settings.mailAccounts.registrationDescription")}
          </p>
        </div>
        <div className="mt-4 grid max-w-4xl gap-2 md:grid-cols-3">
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
      <div className="grid max-w-4xl gap-4 px-5 py-4">
        <SetupSection
          description={t("settings.mailAccounts.identityStepDescription")}
          icon={<UserRound className="size-4" />}
          step="1"
          title={t("settings.mailAccounts.identity")}
        >
          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              label={t("settings.mailAccounts.displayName")}
              onChange={(value) =>
                onDraftChange({ ...draft, displayName: value })
              }
              value={draft.displayName}
            />
            <TextField
              label={t("settings.mailAccounts.emailAddress")}
              onChange={(value) =>
                onDraftChange({ ...draft, emailAddress: value })
              }
              type="email"
              value={draft.emailAddress}
            />
          </div>
        </SetupSection>
        <div className="grid gap-4 xl:grid-cols-2">
          <ConnectionSection
            connection={draft.imap}
            description={t("settings.mailAccounts.imapDescription")}
            icon={<Inbox className="size-4" />}
            onChange={(imap) => onDraftChange({ ...draft, imap })}
            passwordPlaceholder={passwordPlaceholder}
            step="2"
            title={t("settings.mailAccounts.imap")}
          />
          <ConnectionSection
            connection={draft.smtp}
            description={t("settings.mailAccounts.smtpDescription")}
            icon={<Send className="size-4" />}
            onChange={(smtp) => onDraftChange({ ...draft, smtp })}
            passwordPlaceholder={passwordPlaceholder}
            step="3"
            title={t("settings.mailAccounts.smtp")}
          />
        </div>
        <FeedbackBanner feedback={feedback} />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t bg-background/95 px-5 py-3">
        <Button
          className="gap-2"
          disabled={busy}
          onClick={onTest}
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
  connection,
  description,
  icon,
  onChange,
  passwordPlaceholder,
  step,
  title,
}: {
  connection: ConnectionDraft;
  description: string;
  icon: ReactNode;
  onChange: (connection: ConnectionDraft) => void;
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
        label={t("settings.mailAccounts.host")}
        onChange={(value) => onChange({ ...connection, host: value })}
        value={connection.host}
      />
      <div className="grid gap-3 md:grid-cols-[1fr_120px]">
        <TextField
          label={t("settings.mailAccounts.username")}
          onChange={(value) => onChange({ ...connection, username: value })}
          value={connection.username}
        />
        <TextField
          label={t("settings.mailAccounts.port")}
          onChange={(value) => onChange({ ...connection, port: value })}
          type="number"
          value={connection.port}
        />
      </div>
      <TextField
        label={t("settings.mailAccounts.password")}
        onChange={(value) => onChange({ ...connection, password: value })}
        placeholder={passwordPlaceholder}
        type="password"
        value={connection.password}
      />
      <label className="flex min-h-10 items-center gap-2 text-xs">
        <input
          checked={connection.secure}
          onChange={(event) =>
            onChange({ ...connection, secure: event.currentTarget.checked })
          }
          type="checkbox"
        />
        <span>{t("settings.mailAccounts.secure")}</span>
      </label>
    </SetupSection>
  );
}

function TextField({
  label,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  value: string;
}) {
  return (
    <label className="grid gap-1 text-xs">
      <span className="font-medium">{label}</span>
      <input
        className="h-9 rounded-md bg-background px-3 text-sm outline-none ring-1 ring-border/70 transition-shadow focus:ring-2 focus:ring-ring"
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        type={type}
        value={value}
      />
    </label>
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
