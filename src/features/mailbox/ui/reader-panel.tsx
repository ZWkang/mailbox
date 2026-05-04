import { Edit3, Paperclip } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailAccount, MailMessageDetail } from "@/ipc/mail/schemas";
import { ComposePanel } from "./compose-panel";
import { PanelStatus } from "./panel-status";
import type {
  ComposeDraftState,
  LoadState,
  ReaderMode,
  SendState,
} from "./types";
import { formatAddressList } from "./utils";

export function ReaderPanel({
  account,
  draft,
  messageState,
  mode,
  onDraftChange,
  onOpenCompose,
  onSend,
  sendState,
}: {
  account?: MailAccount;
  draft: ComposeDraftState;
  messageState: LoadState<MailMessageDetail | undefined>;
  mode: ReaderMode;
  onDraftChange: (draft: ComposeDraftState) => void;
  onOpenCompose: () => void;
  onSend: () => void;
  sendState: SendState;
}) {
  return (
    <section className="hidden min-h-0 bg-card xl:flex xl:flex-col">
      {mode.type === "compose" ? (
        <ComposePanel
          account={account}
          draft={draft}
          onDraftChange={onDraftChange}
          onSend={onSend}
          sendState={sendState}
        />
      ) : (
        <MessageReader
          messageState={messageState}
          onOpenCompose={onOpenCompose}
        />
      )}
    </section>
  );
}

function MessageReader({
  messageState,
  onOpenCompose,
}: {
  messageState: LoadState<MailMessageDetail | undefined>;
  onOpenCompose: () => void;
}) {
  const { t } = useTranslation();

  if (messageState.status === "loading") {
    return <PanelStatus label={t("mailbox.loadingMessage")} />;
  }

  if (messageState.status === "error") {
    return <PanelStatus destructive label={messageState.error} />;
  }

  const message =
    messageState.status === "success" ? messageState.data : undefined;

  if (!message) {
    return <PanelStatus label={t("mailbox.emptyReader")} />;
  }

  return (
    <article className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs">
              {formatAddressList(message.from)}
            </p>
            <h2 className="mt-1 text-balance font-semibold text-lg">
              {message.subject}
            </h2>
          </div>
          <Button className="gap-2" onClick={onOpenCompose} size="sm">
            <Edit3 className="size-4" />
            {t("mailbox.compose")}
          </Button>
        </div>
      </div>
      <dl className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-b px-5 py-3 text-xs">
        <dt className="text-muted-foreground">{t("mailbox.from")}</dt>
        <dd className="min-w-0 truncate">{formatAddressList(message.from)}</dd>
        <dt className="text-muted-foreground">{t("mailbox.to")}</dt>
        <dd className="min-w-0 truncate">{formatAddressList(message.to)}</dd>
        <dt className="text-muted-foreground">{t("mailbox.date")}</dt>
        <dd>{message.date ? new Date(message.date).toLocaleString() : ""}</dd>
      </dl>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p className="whitespace-pre-wrap text-pretty text-sm leading-6">
          {message.bodyText}
        </p>
        {message.attachments.length > 0 && (
          <div className="mt-5">
            <h3 className="font-medium text-xs">{t("mailbox.attachments")}</h3>
            <div className="mt-2 grid gap-2">
              {message.attachments.map((attachment) => (
                <div
                  className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs"
                  key={attachment.id}
                >
                  <Paperclip className="size-3.5 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">
                    {attachment.name ?? t("mailbox.unnamedAttachment")}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {attachment.size}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
