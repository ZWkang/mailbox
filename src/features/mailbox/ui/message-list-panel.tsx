import { Paperclip, RefreshCw, Search, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailFolder, MailMessageSummary } from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";
import { PanelStatus } from "./panel-status";
import type { LoadState } from "./types";
import { formatAddressList, formatDate, getFolderLabel } from "./utils";

export function MessageListPanel({
  folder,
  isSearching,
  messages,
  messagesState,
  onOpenMessage,
  onRefresh,
  searchQuery,
  selectedMessageId,
  setSearchQuery,
}: {
  folder?: MailFolder;
  isSearching: boolean;
  messages: MailMessageSummary[];
  messagesState: LoadState<MailMessageSummary[]>;
  onOpenMessage: (messageId: string) => void;
  onRefresh: () => void;
  searchQuery: string;
  selectedMessageId?: string;
  setSearchQuery: (value: string) => void;
}) {
  const { t } = useTranslation();
  let title = t("mailbox.mailList");
  if (folder) {
    title = getFolderLabel(folder, t);
  }
  if (isSearching) {
    title = t("mailbox.searchResults");
  }
  const countKey = isSearching
    ? "mailbox.localSearchCount"
    : "mailbox.messageCount";
  const emptyKey = isSearching ? "mailbox.emptySearch" : "mailbox.emptyFolder";
  const syncDisabled =
    messagesState.status === "loading" || !folder || isSearching;

  return (
    <section className="flex min-h-0 flex-col border-r bg-card">
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-semibold text-sm">{title}</h2>
            <p className="text-muted-foreground text-xs">
              {messagesState.status === "success"
                ? t(countKey, { count: messages.length })
                : t("mailbox.syncWaiting")}
            </p>
          </div>
          <Button
            aria-label={t("mailbox.actions.sync")}
            disabled={syncDisabled}
            onClick={onRefresh}
            size="icon"
            title={t("mailbox.actions.sync")}
            variant="ghost"
          >
            <RefreshCw
              className={cn(
                "size-4",
                messagesState.status === "loading" && "animate-spin"
              )}
            />
          </Button>
        </div>
        <label className="mt-3 flex h-8 items-center gap-2 rounded-md bg-background px-2 text-xs ring-1 ring-border/70">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            aria-label={t("mailbox.search")}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            onChange={(event) => setSearchQuery(event.currentTarget.value)}
            placeholder={t("mailbox.search")}
            value={searchQuery}
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {messagesState.status === "loading" && (
          <PanelStatus label={t("mailbox.syncing")} />
        )}
        {messagesState.status === "error" && (
          <PanelStatus destructive label={messagesState.error} />
        )}
        {messagesState.status === "success" && messages.length === 0 && (
          <PanelStatus label={t(emptyKey)} />
        )}
        {messagesState.status === "success" &&
          messages.map((message) => (
            <MessageRow
              isSelected={selectedMessageId === message.id}
              key={message.id}
              message={message}
              onOpen={() => onOpenMessage(message.id)}
            />
          ))}
      </div>
    </section>
  );
}

function MessageRow({
  isSelected,
  message,
  onOpen,
}: {
  isSelected: boolean;
  message: MailMessageSummary;
  onOpen: () => void;
}) {
  const contextLabel = [
    message.accountDisplayName,
    message.folderName ?? message.folderPath,
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <button
      className={cn(
        "w-full border-b px-4 py-3 text-left transition-colors",
        isSelected ? "bg-accent/70" : "hover:bg-accent/50"
      )}
      onClick={onOpen}
      type="button"
    >
      <div className="mb-1 flex items-center gap-2">
        <span
          className={cn(
            "size-2 shrink-0 rounded-full",
            message.unread ? "bg-primary" : "bg-transparent"
          )}
        />
        <span className="min-w-0 flex-1 truncate font-medium text-xs">
          {formatAddressList(message.from) || message.subject}
        </span>
        <span className="shrink-0 text-[0.68rem] text-muted-foreground tabular-nums">
          {formatDate(message.date)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate font-medium text-sm">
          {message.subject}
        </p>
        {message.starred && <Star className="size-3 text-warning" />}
      </div>
      <p className="mt-1 line-clamp-2 text-muted-foreground text-xs">
        {message.preview}
      </p>
      {contextLabel && (
        <p className="mt-2 truncate text-[0.68rem] text-muted-foreground">
          {contextLabel}
        </p>
      )}
      {message.hasAttachments && (
        <div className="mt-2 flex items-center gap-1 text-[0.68rem] text-muted-foreground">
          <Paperclip className="size-3" />
          <span>{message.attachments.length}</span>
        </div>
      )}
    </button>
  );
}
