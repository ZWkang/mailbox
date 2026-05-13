import {
  FolderInput,
  Inbox,
  Loader2,
  Paperclip,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { type MouseEventHandler, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailFolder, MailMessageSummary } from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";
import { PanelStatus } from "./panel-status";
import type { LoadState, MessagePendingAction } from "./types";
import { formatAddressList, formatDate, getFolderLabel } from "./utils";

export function MessageListPanel({
  folder,
  isSearching,
  messages,
  messagesState,
  onDeleteMessage,
  onMoveMessageToInbox,
  onMoveMessageToTrash,
  onOpenMessage,
  onRefresh,
  pendingMessageAction,
  searchQuery,
  selectedMessageId,
  setSearchQuery,
  shouldShowMoveToInbox,
  shouldShowMoveToTrash,
}: {
  folder?: MailFolder;
  isSearching: boolean;
  messages: MailMessageSummary[];
  messagesState: LoadState<MailMessageSummary[]>;
  onDeleteMessage: (messageId: string) => void;
  onMoveMessageToInbox: (messageId: string) => void;
  onMoveMessageToTrash: (messageId: string) => void;
  onOpenMessage: (messageId: string) => void;
  onRefresh: () => void;
  pendingMessageAction?: MessagePendingAction;
  searchQuery: string;
  selectedMessageId?: string;
  setSearchQuery: (value: string) => void;
  shouldShowMoveToInbox: (message: MailMessageSummary) => boolean;
  shouldShowMoveToTrash: (message: MailMessageSummary) => boolean;
}) {
  const { t } = useTranslation();
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    messageId: string;
    x: number;
    y: number;
  }>();
  const unreadCount = messages.reduce(
    (count, message) => count + (message.unread ? 1 : 0),
    0
  );
  const contextMessage = contextMenu
    ? messages.find((message) => message.id === contextMenu.messageId)
    : undefined;
  const pendingContextAction =
    contextMessage?.id === pendingMessageAction?.messageId;
  let title = t("mailbox.mailList");
  if (folder) {
    title = getFolderLabel(folder, t);
  }
  if (isSearching) {
    title = t("mailbox.searchResults");
  }
  let countKey = "mailbox.messageCount";
  if (isSearching) {
    countKey = "mailbox.localSearchCount";
  } else if (unreadCount > 0) {
    countKey = "mailbox.messageCountWithUnread";
  }
  const emptyKey = isSearching ? "mailbox.emptySearch" : "mailbox.emptyFolder";
  const syncDisabled =
    messagesState.status === "loading" || !folder || isSearching;

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (contextMenuRef.current?.contains(event.target as Node)) {
        return;
      }

      setContextMenu(undefined);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setContextMenu(undefined);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (
      contextMenu &&
      !messages.some((message) => message.id === contextMenu.messageId)
    ) {
      setContextMenu(undefined);
    }
  }, [contextMenu, messages]);

  return (
    <section className="flex min-h-0 flex-col border-r bg-card">
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-semibold text-sm">{title}</h2>
            <p className="text-muted-foreground text-xs">
              {messagesState.status === "success"
                ? t(countKey, { count: messages.length, unreadCount })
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
              onContextMenu={(event) => {
                event.preventDefault();
                if (pendingMessageAction?.messageId === message.id) {
                  return;
                }

                setContextMenu({
                  messageId: message.id,
                  x: event.clientX,
                  y: event.clientY,
                });
              }}
              onOpen={() => onOpenMessage(message.id)}
              pendingAction={
                pendingMessageAction?.messageId === message.id
                  ? pendingMessageAction
                  : undefined
              }
            />
          ))}
      </div>
      {contextMenu && contextMessage && (
        <div
          aria-label={t("mailbox.messageMenu")}
          className="fixed z-50 min-w-44 rounded-md border bg-popover p-1 text-popover-foreground text-xs shadow-md"
          ref={contextMenuRef}
          role="menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {shouldShowMoveToTrash(contextMessage) && (
            <button
              className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              disabled={pendingContextAction}
              onClick={() => {
                setContextMenu(undefined);
                onMoveMessageToTrash(contextMessage.id);
              }}
              role="menuitem"
              type="button"
            >
              <FolderInput className="size-3.5" />
              <span>{t("mailbox.actions.moveToTrash")}</span>
            </button>
          )}
          {shouldShowMoveToInbox(contextMessage) && (
            <button
              className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              disabled={pendingContextAction}
              onClick={() => {
                setContextMenu(undefined);
                onMoveMessageToInbox(contextMessage.id);
              }}
              role="menuitem"
              type="button"
            >
              <Inbox className="size-3.5" />
              <span>{t("mailbox.actions.moveToInbox")}</span>
            </button>
          )}
          <button
            className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={pendingContextAction}
            onClick={() => {
              setContextMenu(undefined);
              onDeleteMessage(contextMessage.id);
            }}
            role="menuitem"
            type="button"
          >
            <Trash2 className="size-3.5" />
            <span>{t("mailbox.actions.delete")}</span>
          </button>
        </div>
      )}
    </section>
  );
}

function MessageRow({
  isSelected,
  message,
  onContextMenu,
  onOpen,
  pendingAction,
}: {
  isSelected: boolean;
  message: MailMessageSummary;
  onContextMenu: MouseEventHandler<HTMLButtonElement>;
  onOpen: () => void;
  pendingAction?: MessagePendingAction;
}) {
  const contextLabel = [
    message.accountDisplayName,
    message.folderName ?? message.folderPath,
  ]
    .filter(Boolean)
    .join(" / ");
  const attachmentCount = message.attachments.filter(
    (attachment) => !attachment.related
  ).length;
  const isPending = Boolean(pendingAction);
  const pendingLabel = getPendingLabel(pendingAction);
  const { t } = useTranslation();

  return (
    <button
      aria-busy={isPending}
      className={cn(
        "relative w-full overflow-hidden border-b px-4 py-3 text-left transition-colors",
        isPending && "cursor-wait bg-accent/40",
        isSelected && !isPending ? "bg-accent/70" : "hover:bg-accent/50"
      )}
      onClick={() => {
        if (!isPending) {
          onOpen();
        }
      }}
      onContextMenu={onContextMenu}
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
        <p
          className={cn(
            "min-w-0 flex-1 truncate font-medium text-sm",
            message.unread ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {message.subject}
        </p>
        {isPending && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-background px-1.5 py-0.5 text-[0.68rem] text-muted-foreground ring-1 ring-border/70">
            <Loader2 className="size-3 animate-spin" />
            <span>{t(pendingLabel)}</span>
          </span>
        )}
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
      {attachmentCount > 0 && (
        <div className="mt-2 flex items-center gap-1 text-[0.68rem] text-muted-foreground">
          <Paperclip className="size-3" />
          <span>{attachmentCount}</span>
        </div>
      )}
    </button>
  );
}

function getPendingLabel(action?: MessagePendingAction): string {
  if (action?.type === "moveToTrash") {
    return "mailbox.actions.movingToTrash";
  }

  if (action?.type === "moveToInbox") {
    return "mailbox.actions.movingToInbox";
  }

  return "mailbox.actions.deletingMessage";
}
