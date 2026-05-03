import { Link } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Inbox,
  Mail,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings as SettingsIcon,
  Star,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getMailMessage,
  listMailAccounts,
  listMailFolders,
  searchMailMessages,
  sendMailMessage,
  syncMailFolder,
} from "@/actions/mail";
import LangToggle from "@/components/lang-toggle";
import ToggleTheme from "@/components/toggle-theme";
import { Button } from "@/components/ui/button";
import type {
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  SendMailMessageOutput,
} from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";

const SYNC_LIMIT = 50;

interface ComposeDraftState {
  body: string;
  subject: string;
  to: string;
}

type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { data: T; status: "success" }
  | { error: string; status: "error" };

type ReaderMode = { messageId?: string; type: "message" } | { type: "compose" };

type SendState =
  | { status: "idle" }
  | { status: "sending" }
  | { result: SendMailMessageOutput; status: "sent" }
  | { error: string; status: "error" };

const EMPTY_DRAFT: ComposeDraftState = {
  body: "",
  subject: "",
  to: "",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function getFolderLabel(folder: MailFolder, t: TFunction): string {
  const specialUse = folder.specialUse?.toLowerCase();

  if (specialUse === "\\inbox" || folder.path.toLowerCase() === "inbox") {
    return t("mailbox.folders.inbox");
  }
  if (specialUse === "\\sent") {
    return t("mailbox.folders.sent");
  }
  if (specialUse === "\\drafts") {
    return t("mailbox.folders.drafts");
  }
  if (specialUse === "\\archive") {
    return t("mailbox.folders.archive");
  }
  if (specialUse === "\\trash") {
    return t("mailbox.folders.trash");
  }

  return folder.name || folder.path;
}

function pickDefaultFolder(folders: MailFolder[]): MailFolder | undefined {
  return (
    folders.find((folder) => folder.specialUse?.toLowerCase() === "\\inbox") ??
    folders.find((folder) => folder.path.toLowerCase() === "inbox") ??
    folders[0]
  );
}

function formatAddressList(addresses: MailMessageSummary["from"]): string {
  if (addresses.length === 0) {
    return "";
  }

  return addresses
    .map((item) => item.name || item.address)
    .filter(Boolean)
    .join(", ");
}

function formatDate(value: string | undefined): string {
  if (!value) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}

export function MailboxPage() {
  const { t } = useTranslation();
  const [accountsState, setAccountsState] = useState<LoadState<MailAccount[]>>({
    status: "idle",
  });
  const [foldersState, setFoldersState] = useState<LoadState<MailFolder[]>>({
    status: "idle",
  });
  const [messagesState, setMessagesState] = useState<
    LoadState<MailMessageSummary[]>
  >({ status: "idle" });
  const [messageState, setMessageState] = useState<
    LoadState<MailMessageDetail | undefined>
  >({ status: "idle" });
  const [searchState, setSearchState] = useState<
    LoadState<MailMessageSummary[]>
  >({ status: "idle" });
  const [selectedAccountId, setSelectedAccountId] = useState<string>();
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>();
  const [readerMode, setReaderMode] = useState<ReaderMode>({ type: "message" });
  const [draft, setDraft] = useState<ComposeDraftState>(EMPTY_DRAFT);
  const [sendState, setSendState] = useState<SendState>({ status: "idle" });
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const accounts = accountsState.status === "success" ? accountsState.data : [];
  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId
  );
  const folders = foldersState.status === "success" ? foldersState.data : [];
  const selectedFolder = folders.find(
    (folder) => folder.path === selectedFolderPath
  );
  const messages = messagesState.status === "success" ? messagesState.data : [];
  const isSearching = searchQuery.trim().length > 0;
  const visibleMessages =
    isSearching && searchState.status === "success"
      ? searchState.data
      : messages;
  const visibleMessagesState = isSearching ? searchState : messagesState;

  useEffect(() => {
    let active = true;

    setAccountsState({ status: "loading" });
    listMailAccounts()
      .then((items) => {
        if (!active) {
          return;
        }

        setAccountsState({ data: items, status: "success" });
        setSelectedAccountId((current) =>
          current && items.some((account) => account.id === current)
            ? current
            : items[0]?.id
        );
      })
      .catch((error: unknown) => {
        if (active) {
          setAccountsState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedAccountId) {
      setFoldersState({ status: "idle" });
      setSelectedFolderPath(undefined);
      return;
    }

    let active = true;

    setFoldersState({ status: "loading" });
    setMessagesState({ status: "idle" });
    setMessageState({ status: "idle" });
    listMailFolders({ accountId: selectedAccountId })
      .then((items) => {
        if (!active) {
          return;
        }

        setFoldersState({ data: items, status: "success" });
        setSelectedFolderPath(pickDefaultFolder(items)?.path);
      })
      .catch((error: unknown) => {
        if (active) {
          setFoldersState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedAccountId]);

  useEffect(() => {
    const syncRequestKey = refreshKey;

    if (!(selectedAccountId && selectedFolderPath)) {
      setMessagesState({ status: "idle" });
      setReaderMode({ type: "message" });
      return;
    }

    let active = true;

    setMessagesState({ status: "loading" });
    setMessageState({ status: "idle" });
    syncMailFolder({
      accountId: selectedAccountId,
      folderPath: selectedFolderPath,
      limit: SYNC_LIMIT,
    })
      .then((items) => {
        if (!(active && syncRequestKey === refreshKey)) {
          return;
        }

        setMessagesState({ data: items, status: "success" });
        setReaderMode((current) => {
          if (
            current.type === "message" &&
            current.messageId &&
            items.some((message) => message.id === current.messageId)
          ) {
            return current;
          }

          return { messageId: items[0]?.id, type: "message" };
        });
      })
      .catch((error: unknown) => {
        if (active && syncRequestKey === refreshKey) {
          setMessagesState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedAccountId, selectedFolderPath, refreshKey]);

  useEffect(() => {
    if (!(readerMode.type === "message" && readerMode.messageId)) {
      setMessageState({ status: "idle" });
      return;
    }

    let active = true;

    setMessageState({ status: "loading" });
    getMailMessage(readerMode.messageId)
      .then((message) => {
        if (active) {
          setMessageState({ data: message, status: "success" });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMessageState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [readerMode]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setSearchState({ status: "idle" });
      return;
    }

    let active = true;

    setSearchState({ status: "loading" });
    searchMailMessages({
      limit: SYNC_LIMIT,
      query,
    })
      .then((items) => {
        if (active) {
          setSearchState({ data: items, status: "success" });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSearchState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [searchQuery]);

  async function sendDraft() {
    if (!selectedAccountId) {
      return;
    }

    setSendState({ status: "sending" });
    try {
      const result = await sendMailMessage({
        accountId: selectedAccountId,
        body: draft.body,
        subject: draft.subject,
        to: draft.to,
      });
      setSendState({ result, status: "sent" });
      setDraft(EMPTY_DRAFT);
    } catch (error) {
      setSendState({
        error: getErrorMessage(error),
        status: "error",
      });
    }
  }

  if (accountsState.status === "loading" || accountsState.status === "idle") {
    return <MailboxLoading title={t("mailbox.title")} />;
  }

  if (accountsState.status === "error") {
    return (
      <MailboxFailure
        message={accountsState.error}
        title={t("mailbox.title")}
      />
    );
  }

  if (accounts.length === 0) {
    return <MailboxEmptyState />;
  }

  return (
    <section
      aria-label={t("mailbox.title")}
      className="grid h-full min-h-0 overflow-hidden bg-background md:grid-cols-[260px_380px] xl:grid-cols-[260px_380px_minmax(0,1fr)]"
    >
      <MailboxSidebar
        accounts={accounts}
        folders={folders}
        foldersState={foldersState}
        onCompose={() => setReaderMode({ type: "compose" })}
        onSelectAccount={setSelectedAccountId}
        onSelectFolder={setSelectedFolderPath}
        selectedAccountId={selectedAccountId}
        selectedFolderPath={selectedFolderPath}
      />
      <MessageListPanel
        folder={selectedFolder}
        isSearching={isSearching}
        messages={visibleMessages}
        messagesState={visibleMessagesState}
        onOpenMessage={(messageId) =>
          setReaderMode({ messageId, type: "message" })
        }
        onRefresh={() => setRefreshKey((value) => value + 1)}
        searchQuery={searchQuery}
        selectedMessageId={
          readerMode.type === "message" ? readerMode.messageId : undefined
        }
        setSearchQuery={setSearchQuery}
      />
      <ReaderPanel
        account={selectedAccount}
        draft={draft}
        messageState={messageState}
        mode={readerMode}
        onDraftChange={setDraft}
        onOpenCompose={() => setReaderMode({ type: "compose" })}
        onSend={sendDraft}
        sendState={sendState}
      />
    </section>
  );
}

function MailboxLoading({ title }: { title: string }) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center bg-background">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <RefreshCw className="size-4 animate-spin" />
        <span>{title}</span>
      </div>
    </section>
  );
}

function MailboxFailure({
  message,
  title,
}: {
  message: string;
  title: string;
}) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center bg-background px-6">
      <div className="max-w-md rounded-md bg-card p-4 shadow-sm ring-1 ring-border/70">
        <div className="flex items-center gap-2 font-medium text-sm">
          <AlertCircle className="size-4 text-destructive" />
          <span>{title}</span>
        </div>
        <p className="mt-2 text-muted-foreground text-sm">{message}</p>
      </div>
    </section>
  );
}

function MailboxEmptyState() {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("mailbox.title")}
      className="flex h-full min-h-0 items-center justify-center bg-background px-6"
    >
      <div className="max-w-md rounded-md bg-card p-5 text-center shadow-sm ring-1 ring-border/70">
        <div className="mx-auto flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Mail className="size-5" />
        </div>
        <h1 className="mt-3 font-semibold text-base">
          {t("mailbox.emptyAccountsTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          {t("mailbox.emptyAccountsDescription")}
        </p>
        <Button asChild className="mt-4 gap-2" size="sm">
          <Link to="/settings">
            <SettingsIcon className="size-4" />
            {t("mailbox.openAccountSettings")}
          </Link>
        </Button>
      </div>
    </section>
  );
}

function MailboxSidebar({
  accounts,
  folders,
  foldersState,
  onCompose,
  onSelectAccount,
  onSelectFolder,
  selectedAccountId,
  selectedFolderPath,
}: {
  accounts: MailAccount[];
  folders: MailFolder[];
  foldersState: LoadState<MailFolder[]>;
  onCompose: () => void;
  onSelectAccount: (accountId: string) => void;
  onSelectFolder: (folderPath: string) => void;
  selectedAccountId?: string;
  selectedFolderPath?: string;
}) {
  const { t } = useTranslation();

  return (
    <aside className="hidden min-h-0 border-r bg-sidebar/80 md:flex md:flex-col">
      <div className="draglayer border-b px-3 py-1">
        <div className="flex h-8 items-center justify-between gap-2 group-data-[platform=darwin]/app-shell:pl-[76px]">
          <h1 className="truncate font-semibold text-sm">
            {t("mailbox.title")}
          </h1>
          <div className="no-drag flex items-center gap-1">
            <LangToggle />
            <ToggleTheme />
          </div>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
        <Button className="mb-3 w-full justify-start gap-2" onClick={onCompose}>
          <Edit3 className="size-4" />
          {t("mailbox.compose")}
        </Button>
        <SidebarSection title={t("mailbox.sections.accounts")}>
          {accounts.map((account) => (
            <button
              className={cn(
                "flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                selectedAccountId === account.id
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/70"
              )}
              key={account.id}
              onClick={() => onSelectAccount(account.id)}
              type="button"
            >
              <span className="size-2 shrink-0 rounded-full bg-success" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-xs">
                  {account.displayName}
                </span>
                <span className="block truncate text-[0.68rem] text-muted-foreground">
                  {account.emailAddress}
                </span>
              </span>
            </button>
          ))}
        </SidebarSection>
        <SidebarSection title={t("mailbox.sections.folders")}>
          {foldersState.status === "loading" && (
            <SidebarStatus label={t("mailbox.loadingFolders")} />
          )}
          {foldersState.status === "error" && (
            <SidebarStatus destructive label={foldersState.error} />
          )}
          {foldersState.status === "success" &&
            folders.map((folder) => (
              <FolderButton
                folder={folder}
                isSelected={selectedFolderPath === folder.path}
                key={folder.path}
                onSelect={() => onSelectFolder(folder.path)}
              />
            ))}
        </SidebarSection>
      </div>
      <div className="border-t p-3">
        <Button
          asChild
          className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
          size="sm"
          variant="ghost"
        >
          <Link
            aria-label={t("settings.title")}
            title={t("settings.title")}
            to="/settings"
          >
            <SettingsIcon className="size-4 text-muted-foreground" />
            {t("settings.title")}
          </Link>
        </Button>
      </div>
    </aside>
  );
}

function SidebarSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="mb-4">
      <h2 className="mb-1 px-2 font-medium text-[0.68rem] text-muted-foreground uppercase tracking-normal">
        {title}
      </h2>
      <div className="space-y-1">{children}</div>
    </section>
  );
}

function SidebarStatus({
  destructive,
  label,
}: {
  destructive?: boolean;
  label: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md px-2 py-2 text-xs",
        destructive ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {label}
    </div>
  );
}

function FolderButton({
  folder,
  isSelected,
  onSelect,
}: {
  folder: MailFolder;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const label = getFolderLabel(folder, t);

  return (
    <button
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/70"
      )}
      onClick={onSelect}
      type="button"
    >
      <Inbox className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {folder.unreadCount > 0 && (
        <span className="text-muted-foreground tabular-nums">
          {folder.unreadCount}
        </span>
      )}
    </button>
  );
}

function MessageListPanel({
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

function PanelStatus({
  destructive,
  label,
}: {
  destructive?: boolean;
  label: string;
}) {
  return (
    <div
      className={cn(
        "px-4 py-4 text-sm",
        destructive ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {label}
    </div>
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

function ReaderPanel({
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

function ComposePanel({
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
