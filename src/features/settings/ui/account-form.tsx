import { CheckCircle2, KeyRound, MailPlus, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SectionHeader } from "./section-header";
import type { AccountImportDraft, FeedbackState } from "./types";

export function AccountForm({
  feedback,
  importDraft,
  onDelete,
  onImport,
  onImportDraftChange,
  selectedAccountId,
}: {
  feedback: FeedbackState;
  importDraft: AccountImportDraft;
  onDelete: () => void;
  onImport: () => void;
  onImportDraftChange: (draft: AccountImportDraft) => void;
  selectedAccountId?: string;
}) {
  const { t } = useTranslation();
  const busy = feedback.status === "loading";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onImport();
  }

  return (
    <form className="flex h-full min-h-0 min-w-0 flex-col" onSubmit={submit}>
      <div className="border-border/70 border-b p-5">
        <div className="min-w-0 max-w-2xl">
          <p className="font-medium text-sm">
            {t("settings.mailAccounts.hotmailImport")}
          </p>
          <p className="mt-1 text-muted-foreground text-xs leading-5">
            {t("settings.mailAccounts.hotmailImportDescription")}
          </p>
        </div>
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <section className="grid gap-4 p-5">
          <SectionHeader
            description={t("settings.mailAccounts.importTextDescription")}
            icon={<MailPlus className="size-4" />}
            title={t("settings.mailAccounts.importText")}
          />
          <div className="grid gap-2">
            <Label htmlFor="hotmail-import-delimiter">
              {t("settings.mailAccounts.importDelimiter")}
            </Label>
            <Input
              className="h-9 max-w-48 bg-background px-3 font-mono text-sm"
              id="hotmail-import-delimiter"
              onChange={(event) =>
                onImportDraftChange({
                  ...importDraft,
                  delimiter: event.currentTarget.value,
                })
              }
              value={importDraft.delimiter}
            />
          </div>
          <div className="grid min-h-0 gap-2">
            <Label htmlFor="hotmail-import-text">
              {t("settings.mailAccounts.importLines")}
            </Label>
            <Textarea
              className="min-h-72 resize-y bg-background p-3 font-mono text-xs leading-5"
              id="hotmail-import-text"
              onChange={(event) =>
                onImportDraftChange({
                  ...importDraft,
                  text: event.currentTarget.value,
                })
              }
              placeholder={t("settings.mailAccounts.importPlaceholder")}
              spellCheck={false}
              value={importDraft.text}
            />
          </div>
          <div className="rounded-md bg-muted/35 p-3 text-muted-foreground text-xs leading-5">
            {t("settings.mailAccounts.importValidationNote")}
          </div>
        </section>
      </div>
      <AccountActionBar
        busy={busy}
        feedback={feedback}
        hasSelectedAccount={Boolean(selectedAccountId)}
        onDelete={onDelete}
      />
    </form>
  );
}

function AccountActionBar({
  busy,
  feedback,
  hasSelectedAccount,
  onDelete,
}: {
  busy: boolean;
  feedback: FeedbackState;
  hasSelectedAccount: boolean;
  onDelete: () => void;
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
        <Button className="gap-2" disabled={busy} type="submit">
          <KeyRound className="size-4" />
          {t("settings.mailAccounts.importAccounts")}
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
      className="flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-success text-xs"
      role="status"
    >
      <CheckCircle2 className="size-3.5" />
      <span>{feedback.message}</span>
    </div>
  );
}
