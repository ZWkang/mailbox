import type { TFunction } from "i18next";
import {
  Archive,
  CheckCheck,
  Edit3,
  Inbox,
  Paperclip,
  RefreshCw,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import LangToggle from "@/components/lang-toggle";
import ToggleTheme from "@/components/toggle-theme";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/tailwind";
import {
  accounts,
  initialDraft,
  messages,
  smartViews,
} from "../model/demo-data";
import type {
  ComposeDraftState,
  MailboxAccount,
  MailboxAccountStatus,
  MailboxFolder,
  MailboxSmartView,
  MailboxView,
  MailMessage,
  ReaderMode,
} from "../model/types";

const defaultView: MailboxView = { type: "smart", id: "unified-inbox" };
const initialReader: ReaderMode = {
  type: "message",
  messageId: messages[0].id,
};

export function MailboxPage() {
  const { t } = useTranslation();
  const [selectedView, setSelectedView] = useState<MailboxView>(defaultView);
  const [readerMode, setReaderMode] = useState<ReaderMode>(initialReader);
  const [draft, setDraft] = useState<ComposeDraftState>(initialDraft);
  const selectedMessage = useSelectedMessage(readerMode);
  const visibleMessages = useVisibleMessages(selectedView);
  const selectedViewLabel = getViewLabel(selectedView, t);

  function openMessage(messageId: string) {
    setReaderMode({ type: "message", messageId });
  }

  function openCompose() {
    setReaderMode({ type: "compose" });
  }

  return (
    <section
      aria-label={t("mailbox.title")}
      className="grid h-full min-h-0 overflow-hidden rounded-lg border bg-background shadow-sm md:grid-cols-[260px_minmax(360px,1fr)] xl:grid-cols-[260px_minmax(360px,0.92fr)_minmax(430px,1.08fr)]"
    >
      <MailboxSidebar
        onCompose={openCompose}
        onSelectView={setSelectedView}
        selectedView={selectedView}
      />
      <MessageListPanel
        messages={visibleMessages}
        onOpenMessage={openMessage}
        selectedMessageId={
          readerMode.type === "message" ? readerMode.messageId : undefined
        }
        selectedViewLabel={selectedViewLabel}
      />
      <ReaderPanel
        draft={draft}
        mode={readerMode}
        onDraftChange={setDraft}
        onOpenCompose={openCompose}
        selectedMessage={selectedMessage}
      />
    </section>
  );
}

function MailboxSidebar({
  onCompose,
  onSelectView,
  selectedView,
}: {
  onCompose: () => void;
  onSelectView: (view: MailboxView) => void;
  selectedView: MailboxView;
}) {
  const { t } = useTranslation();

  return (
    <aside className="hidden min-h-0 border-r bg-sidebar/80 md:flex md:flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate font-semibold text-sm">
                {t("mailbox.title")}
              </h1>
              <p className="truncate text-[0.68rem] text-muted-foreground">
                {t("mailbox.demoDataNotice")}
              </p>
            </div>
            <Button
              aria-label={t("mailbox.compose")}
              onClick={onCompose}
              size="icon"
              title={t("mailbox.compose")}
              type="button"
            >
              <Edit3 />
            </Button>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <LangToggle />
            <ToggleTheme />
          </div>
        </div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <SidebarSection title={t("mailbox.sections.unified")}>
          {smartViews.map((view) => (
            <SmartViewButton
              isSelected={
                selectedView.type === "smart" && selectedView.id === view.id
              }
              key={view.id}
              onSelect={() => onSelectView({ type: "smart", id: view.id })}
              view={view}
            />
          ))}
        </SidebarSection>
        <SidebarSection title={t("mailbox.sections.accounts")}>
          {accounts.map((account) => (
            <AccountGroup
              account={account}
              key={account.id}
              onSelectView={onSelectView}
              selectedView={selectedView}
            />
          ))}
        </SidebarSection>
      </nav>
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
      <h2 className="px-2 pb-1 font-medium text-[0.64rem] text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="space-y-0.5">{children}</div>
    </section>
  );
}

function SmartViewButton({
  isSelected,
  onSelect,
  view,
}: {
  isSelected: boolean;
  onSelect: () => void;
  view: MailboxSmartView;
}) {
  const { t } = useTranslation();
  const Icon = view.id === "starred" ? Star : Inbox;

  return (
    <button
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/70"
      )}
      onClick={onSelect}
      type="button"
    >
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{t(view.labelKey)}</span>
      {view.unreadCount > 0 && (
        <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[0.625rem] text-primary">
          {view.unreadCount}
        </span>
      )}
    </button>
  );
}

function AccountGroup({
  account,
  onSelectView,
  selectedView,
}: {
  account: MailboxAccount;
  onSelectView: (view: MailboxView) => void;
  selectedView: MailboxView;
}) {
  const { t } = useTranslation();

  return (
    <section className="mb-3">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <StatusDot status={account.status} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium text-xs">{account.name}</div>
          <div className="truncate text-[0.68rem] text-muted-foreground">
            {account.address}
          </div>
        </div>
        <span className="text-[0.68rem] text-muted-foreground">
          {account.unreadCount}
        </span>
      </div>
      <div className="space-y-0.5 pl-4">
        {account.folders.map((folder) => (
          <FolderButton
            folder={folder}
            isSelected={
              selectedView.type === "folder" &&
              selectedView.accountId === account.id &&
              selectedView.folderId === folder.id
            }
            key={folder.id}
            label={t(folder.labelKey)}
            onSelect={() =>
              onSelectView({
                type: "folder",
                accountId: account.id,
                folderId: folder.id,
              })
            }
          />
        ))}
      </div>
    </section>
  );
}

function FolderButton({
  folder,
  isSelected,
  label,
  onSelect,
}: {
  folder: MailboxFolder;
  isSelected: boolean;
  label: string;
  onSelect: () => void;
}) {
  const FolderIcon = getFolderIcon(folder.kind);

  return (
    <button
      className={cn(
        "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/70"
      )}
      onClick={onSelect}
      type="button"
    >
      <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {folder.unreadCount > 0 && (
        <span className="text-[0.68rem] text-muted-foreground">
          {folder.unreadCount}
        </span>
      )}
    </button>
  );
}

function MessageListPanel({
  messages: visibleMessages,
  onOpenMessage,
  selectedMessageId,
  selectedViewLabel,
}: {
  messages: MailMessage[];
  onOpenMessage: (messageId: string) => void;
  selectedMessageId?: string;
  selectedViewLabel: string;
}) {
  const { t } = useTranslation();

  return (
    <section className="min-h-0 border-r bg-background">
      <div className="border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label={t("mailbox.search")}
              className="h-7 w-full rounded-md border bg-muted/40 pr-2 pl-7 text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/20"
              placeholder={t("mailbox.searchPlaceholder", {
                scope: selectedViewLabel,
              })}
              type="search"
            />
          </div>
          <Button
            aria-label={t("mailbox.actions.sync")}
            size="icon"
            title={t("mailbox.actions.sync")}
            type="button"
            variant="outline"
          >
            <RefreshCw />
          </Button>
        </div>
        <MessageToolbar hasSelection={Boolean(selectedMessageId)} />
      </div>
      <div className="flex h-10 items-center justify-between border-b px-3">
        <h2 className="min-w-0 truncate font-semibold text-sm">
          {selectedViewLabel}
        </h2>
        <span className="shrink-0 text-[0.68rem] text-muted-foreground">
          {t("mailbox.messageCount", { count: visibleMessages.length })}
        </span>
      </div>
      <div className="min-h-0 overflow-y-auto">
        {visibleMessages.map((message) => (
          <MessageListItem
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

function MessageToolbar({ hasSelection }: { hasSelection: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="mt-2 flex items-center gap-1">
      <ToolbarButton
        disabled={!hasSelection}
        icon={<Archive />}
        label={t("mailbox.actions.archive")}
      />
      <ToolbarButton
        disabled={!hasSelection}
        icon={<Trash2 />}
        label={t("mailbox.actions.delete")}
      />
      <ToolbarButton
        disabled={!hasSelection}
        icon={<CheckCheck />}
        label={t("mailbox.actions.markRead")}
      />
      <ToolbarButton
        disabled={!hasSelection}
        icon={<Reply />}
        label={t("mailbox.actions.reply")}
      />
    </div>
  );
}

function ToolbarButton({
  disabled,
  icon,
  label,
}: {
  disabled: boolean;
  icon: ReactNode;
  label: string;
}) {
  return (
    <Button
      aria-label={label}
      disabled={disabled}
      size="icon-sm"
      title={label}
      type="button"
      variant="ghost"
    >
      {icon}
    </Button>
  );
}

function MessageListItem({
  isSelected,
  message,
  onOpen,
}: {
  isSelected: boolean;
  message: MailMessage;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const account = accounts.find((item) => item.id === message.accountId);

  return (
    <button
      className={cn(
        "flex w-full gap-2 border-b px-3 py-2 text-left transition-colors",
        isSelected ? "bg-accent" : "hover:bg-muted/55"
      )}
      onClick={onOpen}
      type="button"
    >
      <span
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          message.unread ? "bg-primary" : "bg-transparent"
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-xs",
              message.unread ? "font-semibold" : "font-medium"
            )}
          >
            {message.fromName}
          </span>
          <span className="shrink-0 text-[0.68rem] text-muted-foreground">
            {message.sentAtLabel}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          {message.starred && (
            <Star className="size-3 shrink-0 fill-primary text-primary" />
          )}
          <p
            className={cn(
              "min-w-0 flex-1 truncate text-xs",
              message.unread ? "font-semibold" : "font-medium"
            )}
          >
            {t(message.subjectKey)}
          </p>
        </div>
        <p className="mt-0.5 line-clamp-2 text-[0.72rem] text-muted-foreground leading-snug">
          {t(message.previewKey)}
        </p>
        <div className="mt-1 flex items-center gap-2 text-[0.66rem] text-muted-foreground">
          <span className="truncate rounded-sm bg-muted px-1.5 py-0.5">
            {account?.address}
          </span>
          {message.hasAttachments && <Paperclip className="size-3" />}
        </div>
      </div>
    </button>
  );
}

function ReaderPanel({
  draft,
  mode,
  onDraftChange,
  onOpenCompose,
  selectedMessage,
}: {
  draft: ComposeDraftState;
  mode: ReaderMode;
  onDraftChange: (draft: ComposeDraftState) => void;
  onOpenCompose: () => void;
  selectedMessage?: MailMessage;
}) {
  return (
    <section className="hidden min-h-0 bg-card xl:flex xl:flex-col">
      {mode.type === "compose" ? (
        <ComposePanel draft={draft} onDraftChange={onDraftChange} />
      ) : (
        <MessageReader
          message={selectedMessage}
          onOpenCompose={onOpenCompose}
        />
      )}
    </section>
  );
}

function MessageReader({
  message,
  onOpenCompose,
}: {
  message?: MailMessage;
  onOpenCompose: () => void;
}) {
  const { t } = useTranslation();

  if (!message) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center text-muted-foreground text-sm">
        {t("mailbox.emptyReader")}
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <div className="min-w-0">
          <p className="truncate text-[0.68rem] text-muted-foreground">
            {message.fromAddress}
          </p>
          <h2 className="truncate font-semibold text-base">
            {t(message.subjectKey)}
          </h2>
        </div>
        <Button
          onClick={onOpenCompose}
          size="sm"
          type="button"
          variant="outline"
        >
          <Reply />
          {t("mailbox.actions.reply")}
        </Button>
      </div>
      <article className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <header className="mb-5 rounded-md border bg-background/70 p-3">
          <div className="grid grid-cols-[4rem_minmax(0,1fr)] gap-y-1 text-xs">
            <span className="text-muted-foreground">{t("mailbox.from")}</span>
            <span className="min-w-0 truncate">
              {message.fromName} &lt;{message.fromAddress}&gt;
            </span>
            <span className="text-muted-foreground">{t("mailbox.to")}</span>
            <span className="min-w-0 truncate">
              {message.toName} &lt;{message.toAddress}&gt;
            </span>
            <span className="text-muted-foreground">{t("mailbox.date")}</span>
            <span>{message.sentAtLabel}</span>
          </div>
        </header>
        <div className="space-y-3 text-sm leading-6">
          {message.bodyKeys.map((key) => (
            <p key={key}>{t(key)}</p>
          ))}
        </div>
        {message.attachments.length > 0 && (
          <section className="mt-6">
            <h3 className="mb-2 font-medium text-muted-foreground text-xs">
              {t("mailbox.attachments")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {message.attachments.map((attachment) => (
                <span
                  className="inline-flex items-center gap-2 rounded-md border bg-muted/40 px-2.5 py-1.5 text-xs"
                  key={attachment.id}
                >
                  <Paperclip className="size-3.5 text-muted-foreground" />
                  <span>{attachment.name}</span>
                  <span className="text-muted-foreground">
                    {attachment.sizeLabel}
                  </span>
                </span>
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  );
}

function ComposePanel({
  draft,
  onDraftChange,
}: {
  draft: ComposeDraftState;
  onDraftChange: (draft: ComposeDraftState) => void;
}) {
  const { t } = useTranslation();

  return (
    <form className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <div className="min-w-0">
          <p className="text-[0.68rem] text-muted-foreground">
            {t("mailbox.composeMode")}
          </p>
          <h2 className="font-semibold text-base">{t("mailbox.compose")}</h2>
        </div>
        <Button disabled size="sm" type="button">
          <Send />
          {t("mailbox.actions.sendDisabled")}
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

function StatusDot({ status }: { status: MailboxAccountStatus }) {
  const classNameByStatus: Record<MailboxAccountStatus, string> = {
    attention: "bg-destructive",
    synced: "bg-emerald-500",
    syncing: "bg-primary",
  };

  return (
    <span
      className={cn("size-2 shrink-0 rounded-full", classNameByStatus[status])}
    />
  );
}

function useVisibleMessages(selectedView: MailboxView) {
  return useMemo(() => {
    if (selectedView.type === "folder") {
      return messages.filter(
        (message) =>
          message.accountId === selectedView.accountId &&
          message.folderId === selectedView.folderId
      );
    }

    if (selectedView.id === "unread") {
      return messages.filter((message) => message.unread);
    }

    if (selectedView.id === "starred") {
      return messages.filter((message) => message.starred);
    }

    return messages.filter((message) => {
      const account = accounts.find((item) => item.id === message.accountId);
      const folder = account?.folders.find(
        (item) => item.id === message.folderId
      );
      return folder?.kind === "inbox";
    });
  }, [selectedView]);
}

function useSelectedMessage(readerMode: ReaderMode) {
  return useMemo(() => {
    if (readerMode.type !== "message") {
      return undefined;
    }

    return messages.find((message) => message.id === readerMode.messageId);
  }, [readerMode]);
}

function getViewLabel(selectedView: MailboxView, t: TFunction) {
  if (selectedView.type === "smart") {
    const view = smartViews.find((item) => item.id === selectedView.id);
    return view ? t(view.labelKey) : t("mailbox.smartViews.inbox");
  }

  const account = accounts.find((item) => item.id === selectedView.accountId);
  const folder = account?.folders.find(
    (item) => item.id === selectedView.folderId
  );

  if (!(account && folder)) {
    return t("mailbox.smartViews.inbox");
  }

  return `${account.name} / ${t(folder.labelKey)}`;
}

function getFolderIcon(kind: MailboxFolder["kind"]) {
  const icons = {
    archive: Archive,
    drafts: Edit3,
    inbox: Inbox,
    sent: Send,
    trash: Trash2,
  };

  return icons[kind];
}
