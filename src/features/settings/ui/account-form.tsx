import {
  CheckCircle2,
  FileJson,
  Inbox,
  Plug,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import type { Control, UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  connectionSecureFieldName,
  connectionTextFieldName,
  SecureField,
  TextField,
} from "./account-form-fields";
import { SectionHeader } from "./section-header";
import type {
  AccountFormDraft,
  AccountFormMode,
  ConnectionName,
  FeedbackState,
} from "./types";

export function AccountForm({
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
      <form className="flex h-full min-h-0 min-w-0 flex-col" onSubmit={submit}>
        <div className="border-border/70 border-b p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 max-w-2xl">
              <p className="font-medium text-sm">
                {isExistingAccount
                  ? t("settings.mailAccounts.editAccount")
                  : t("settings.mailAccounts.addAccount")}
              </p>
              <p className="mt-1 text-muted-foreground text-xs">
                {t("settings.mailAccounts.configurationDescription")}
              </p>
            </div>
            <Button
              className="gap-1.5"
              onClick={() =>
                onModeChange(formMode === "json" ? "form" : "json")
              }
              size="sm"
              type="button"
              variant="outline"
            >
              <FileJson className="size-3" />
              {formMode === "json"
                ? t("settings.mailAccounts.backToForm")
                : t("settings.mailAccounts.advancedJson")}
            </Button>
          </div>
        </div>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {formMode === "form" ? (
            <AccountFormBody
              control={form.control}
              passwordPlaceholder={passwordPlaceholder}
            />
          ) : (
            <JsonAccountEditor onChange={onJsonTextChange} value={jsonText} />
          )}
        </div>
        <AccountActionBar
          busy={busy}
          feedback={feedback}
          hasSelectedAccount={Boolean(draft.id)}
          onDelete={onDelete}
          onTest={testConnection}
        />
      </form>
    </Form>
  );
}

function AccountFormBody({
  control,
  passwordPlaceholder,
}: {
  control: Control<AccountFormDraft>;
  passwordPlaceholder: string;
}) {
  const { t } = useTranslation();

  return (
    <div>
      <section className="border-border/70 border-b p-5">
        <SectionHeader
          description={t("settings.mailAccounts.identityDescription")}
          icon={<UserRound className="size-4" />}
          title={t("settings.mailAccounts.identity")}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <TextField
            control={control}
            label={t("settings.mailAccounts.displayName")}
            name="displayName"
          />
          <TextField
            control={control}
            label={t("settings.mailAccounts.emailAddress")}
            name="emailAddress"
            type="email"
          />
        </div>
      </section>
      <section className="p-5">
        <SectionHeader
          description={t("settings.mailAccounts.connectionsDescription")}
          icon={<Plug className="size-4" />}
          title={t("settings.mailAccounts.connections")}
        />
        <div className="mt-4 grid gap-4 2xl:grid-cols-2">
          <ConnectionSection
            control={control}
            description={t("settings.mailAccounts.imapDescription")}
            icon={<Inbox className="size-4" />}
            name="imap"
            passwordPlaceholder={passwordPlaceholder}
            title={t("settings.mailAccounts.imap")}
          />
          <ConnectionSection
            control={control}
            description={t("settings.mailAccounts.smtpDescription")}
            icon={<Send className="size-4" />}
            name="smtp"
            passwordPlaceholder={passwordPlaceholder}
            title={t("settings.mailAccounts.smtp")}
          />
        </div>
      </section>
    </div>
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
    <section className="grid gap-4 p-5">
      <SectionHeader
        description={t("settings.mailAccounts.jsonDescription")}
        icon={<FileJson className="size-4" />}
        title={t("settings.mailAccounts.advancedJson")}
      />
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

function ConnectionSection({
  control,
  description,
  icon,
  name,
  passwordPlaceholder,
  title,
}: {
  control: Control<AccountFormDraft>;
  description: string;
  icon: ReactNode;
  name: ConnectionName;
  passwordPlaceholder: string;
  title: string;
}) {
  const { t } = useTranslation();

  return (
    <section className="grid gap-3 rounded-md bg-muted/30 p-4 ring-1 ring-border/70">
      <SectionHeader description={description} icon={icon} title={title} />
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
    </section>
  );
}

function AccountActionBar({
  busy,
  feedback,
  hasSelectedAccount,
  onDelete,
  onTest,
}: {
  busy: boolean;
  feedback: FeedbackState;
  hasSelectedAccount: boolean;
  onDelete: () => void;
  onTest: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-border/70 border-t bg-card/95 p-3 backdrop-blur"
      data-account-action-bar=""
    >
      <div className="min-w-0 flex-1">
        <FeedbackBanner feedback={feedback} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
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
        {hasSelectedAccount && (
          <Button
            className="gap-2"
            disabled={busy}
            onClick={onDelete}
            type="button"
            variant="destructive"
          >
            <Trash2 className="size-4" />
            {t("settings.mailAccounts.delete")}
          </Button>
        )}
      </div>
    </div>
  );
}

function FeedbackBanner({ feedback }: { feedback: FeedbackState }) {
  if (feedback.status === "idle") {
    return null;
  }

  if (feedback.status === "loading") {
    return (
      <div
        className="rounded-md bg-muted px-3 py-2 text-muted-foreground text-xs"
        role="status"
      >
        {feedback.label}
      </div>
    );
  }

  if (feedback.status === "error") {
    return (
      <div
        className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-xs"
        role="alert"
      >
        {feedback.error}
      </div>
    );
  }

  return (
    <div
      className="rounded-md bg-success/10 px-3 py-2 text-success text-xs"
      role="status"
    >
      {feedback.message}
    </div>
  );
}
