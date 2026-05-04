import { CheckCircle2, Send } from "lucide-react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailAccount } from "@/ipc/mail/schemas";
import type { ComposeDraftState, SendState } from "./types";

export function ComposePanel({
  account,
  draft,
  onDraftChange,
  onSend,
  sendState,
}: {
  account?: MailAccount;
  draft: ComposeDraftState;
  onDraftChange: (draft: ComposeDraftState) => void;
  onSend: () => void;
  sendState: SendState;
}) {
  const { t } = useTranslation();
  const canSend =
    !!account &&
    draft.to.trim().length > 0 &&
    draft.subject.trim().length > 0 &&
    draft.body.trim().length > 0 &&
    sendState.status !== "sending";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) {
      onSend();
    }
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <div className="min-w-0">
          <p className="text-[0.68rem] text-muted-foreground">
            {account?.emailAddress ?? t("mailbox.noAccountSelected")}
          </p>
          <h2 className="font-semibold text-base">{t("mailbox.compose")}</h2>
        </div>
        <Button className="gap-2" disabled={!canSend} size="sm" type="submit">
          <Send className="size-4" />
          {sendState.status === "sending"
            ? t("mailbox.actions.sending")
            : t("mailbox.actions.send")}
        </Button>
      </div>
      <div className="space-y-2 border-b px-4 py-3">
        <ComposeField
          label={t("mailbox.to")}
          onChange={(value) => onDraftChange({ ...draft, to: value })}
          placeholder={t("mailbox.composeToPlaceholder")}
          value={draft.to}
        />
        <ComposeField
          label={t("mailbox.subject")}
          onChange={(value) => onDraftChange({ ...draft, subject: value })}
          placeholder={t("mailbox.composeSubjectPlaceholder")}
          value={draft.subject}
        />
      </div>
      <textarea
        aria-label={t("mailbox.composeBody")}
        className="min-h-0 flex-1 resize-none bg-card px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
        onChange={(event) =>
          onDraftChange({ ...draft, body: event.currentTarget.value })
        }
        placeholder={t("mailbox.composeBodyPlaceholder")}
        value={draft.body}
      />
      <ComposeSendStatus sendState={sendState} />
    </form>
  );
}

function ComposeField({
  label,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <label className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input
        className="h-7 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground"
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

function ComposeSendStatus({ sendState }: { sendState: SendState }) {
  const { t } = useTranslation();

  if (sendState.status === "idle") {
    return null;
  }

  if (sendState.status === "sending") {
    return (
      <div className="border-t px-4 py-2 text-muted-foreground text-xs">
        {t("mailbox.sendingMessage")}
      </div>
    );
  }

  if (sendState.status === "error") {
    return (
      <div className="border-t px-4 py-2 text-destructive text-xs">
        {sendState.error}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 border-t px-4 py-2 text-success text-xs">
      <CheckCircle2 className="size-3.5" />
      <span>
        {sendState.result.append.status === "failed"
          ? t("mailbox.sentWithAppendFailure", {
              error: sendState.result.append.error,
            })
          : t("mailbox.sentMessage")}
      </span>
    </div>
  );
}
