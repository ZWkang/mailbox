import { AlertTriangle, Check, Download, File, Paperclip } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { downloadMailAttachment } from "@/actions/mail";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MailMessageDetail } from "@/ipc/mail/schemas";
import { PanelStatus } from "./panel-status";
import type { LoadState } from "./types";
import { formatAddressList } from "./utils";

type ReadMode = "source" | "text";

type AttachmentDownloadState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved" }
  | { error: string; status: "error" };

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${
    units[unitIndex]
  }`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function AttachmentDownloadIcon({ state }: { state: AttachmentDownloadState }) {
  if (state.status === "saved") {
    return <Check className="size-3.5 text-success" />;
  }

  if (state.status === "saving") {
    return <Paperclip className="size-3.5 animate-pulse" />;
  }

  return <Download className="size-3.5" />;
}

export function ReaderPanel({
  messageState,
}: {
  messageState: LoadState<MailMessageDetail | undefined>;
}) {
  return (
    <section className="hidden min-h-0 bg-card lg:flex lg:flex-col">
      <MessageReader messageState={messageState} />
    </section>
  );
}

function MessageReader({
  messageState,
}: {
  messageState: LoadState<MailMessageDetail | undefined>;
}) {
  const { t } = useTranslation();
  const message =
    messageState.status === "success" ? messageState.data : undefined;

  if (messageState.status === "loading") {
    return <PanelStatus centered label={t("mailbox.loadingMessage")} loading />;
  }

  if (messageState.status === "error") {
    return <PanelStatus destructive label={messageState.error} />;
  }

  if (!message) {
    return <PanelStatus label={t("mailbox.emptyReader")} />;
  }

  return <MessageReaderContent key={message.id} message={message} />;
}

function MessageReaderContent({ message }: { message: MailMessageDetail }) {
  const { t } = useTranslation();
  const hasHtmlBody = Boolean(message.bodyHtml);
  const readModeSwitchId = useId();
  const [readMode, setReadMode] = useState<ReadMode>(() =>
    hasHtmlBody ? "source" : "text"
  );
  const [downloadStates, setDownloadStates] = useState<
    Record<string, AttachmentDownloadState>
  >({});
  const selectedReadMode = hasHtmlBody ? readMode : "text";
  const visibleAttachments = message.attachments.filter(
    (attachment) => !attachment.related
  );

  const handleAttachmentDownload = async (attachmentId: string) => {
    setDownloadStates((current) => ({
      ...current,
      [attachmentId]: { status: "saving" },
    }));

    try {
      const result = await downloadMailAttachment({
        attachmentId,
        messageId: message.id,
      });

      setDownloadStates((current) => ({
        ...current,
        [attachmentId]:
          result.status === "saved" ? { status: "saved" } : { status: "idle" },
      }));
    } catch (error) {
      setDownloadStates((current) => ({
        ...current,
        [attachmentId]: {
          error: getErrorMessage(error),
          status: "error",
        },
      }));
    }
  };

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
          {hasHtmlBody && (
            <div className="flex min-h-10 shrink-0 items-center gap-2 rounded-md border bg-background px-2 text-xs">
              <span
                className={
                  selectedReadMode === "text"
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                }
              >
                {t("mailbox.readerModes.text")}
              </span>
              <Switch
                aria-label={t("mailbox.readerModes.switchToSource")}
                checked={selectedReadMode === "source"}
                id={readModeSwitchId}
                onCheckedChange={(checked) => {
                  setReadMode(checked ? "source" : "text");
                }}
              />
              <Label
                className={
                  selectedReadMode === "source"
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                }
                htmlFor={readModeSwitchId}
              >
                {t("mailbox.readerModes.source")}
              </Label>
            </div>
          )}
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
        {selectedReadMode === "source" && message.bodyHtml ? (
          <iframe
            className="h-full min-h-[32rem] w-full rounded-md border bg-background"
            referrerPolicy="no-referrer"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={message.bodyHtml}
            title={t("mailbox.readerModes.sourceBody")}
          />
        ) : (
          <p className="whitespace-pre-wrap text-pretty text-sm leading-6">
            {message.bodyText}
          </p>
        )}
        {visibleAttachments.length > 0 && (
          <div className="mt-5">
            <h3 className="font-medium text-xs">{t("mailbox.attachments")}</h3>
            <div className="mt-2 grid gap-2">
              {visibleAttachments.map((attachment) => (
                <div
                  className="flex min-h-10 items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs"
                  key={attachment.id}
                >
                  <File className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {attachment.name ?? t("mailbox.unnamedAttachment")}
                    </p>
                    <p className="truncate text-muted-foreground">
                      {attachment.contentType ?? t("mailbox.attachmentFile")} ·{" "}
                      <span className="tabular-nums">
                        {formatFileSize(attachment.size)}
                      </span>
                    </p>
                    {downloadStates[attachment.id]?.status === "error" && (
                      <p className="mt-1 flex items-center gap-1 text-destructive">
                        <AlertTriangle className="size-3" />
                        {downloadStates[attachment.id].error}
                      </p>
                    )}
                  </div>
                  <AttachmentDownloadButton
                    onDownload={() => handleAttachmentDownload(attachment.id)}
                    state={downloadStates[attachment.id] ?? { status: "idle" }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function AttachmentDownloadButton({
  onDownload,
  state,
}: {
  onDownload: () => void;
  state: AttachmentDownloadState;
}) {
  const { t } = useTranslation();

  return (
    <Button
      aria-label={t("mailbox.downloadAttachment")}
      disabled={state.status === "saving"}
      onClick={onDownload}
      size="icon"
      title={t("mailbox.downloadAttachment")}
      type="button"
      variant="ghost"
    >
      <AttachmentDownloadIcon state={state} />
    </Button>
  );
}
