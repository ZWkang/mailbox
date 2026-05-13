import { useTranslation } from "react-i18next";
import type {
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
} from "@/ipc/mail/schemas";
import { MailboxSidebar } from "./mailbox-sidebar";
import { MessageListPanel } from "./message-list-panel";
import { ReaderPanel } from "./reader-panel";
import type { LoadState, MessagePendingAction, ReaderMode } from "./types";

export function MailboxShell({
  accounts,
  folders,
  foldersState,
  isSearching,
  messageState,
  messages,
  messagesState,
  onDeleteMessage,
  onMoveMessageToInbox,
  onMoveMessageToTrash,
  onOpenMessage,
  onRefresh,
  onSelectAccount,
  onSelectFolder,
  pendingMessageAction,
  readerMode,
  searchQuery,
  selectedAccountId,
  selectedFolder,
  selectedFolderPath,
  setSearchQuery,
  shouldShowMoveToInbox,
  shouldShowMoveToTrash,
}: {
  accounts: MailAccount[];
  folders: MailFolder[];
  foldersState: LoadState<MailFolder[]>;
  isSearching: boolean;
  messageState: LoadState<MailMessageDetail | undefined>;
  messages: MailMessageSummary[];
  messagesState: LoadState<MailMessageSummary[]>;
  onDeleteMessage: (messageId: string) => void;
  onMoveMessageToInbox: (messageId: string) => void;
  onMoveMessageToTrash: (messageId: string) => void;
  onOpenMessage: (messageId: string) => void;
  onRefresh: () => void;
  onSelectAccount: (accountId: string) => void;
  onSelectFolder: (folderPath: string) => void;
  pendingMessageAction?: MessagePendingAction;
  readerMode: ReaderMode;
  searchQuery: string;
  selectedAccountId?: string;
  selectedFolder?: MailFolder;
  selectedFolderPath?: string;
  setSearchQuery: (value: string) => void;
  shouldShowMoveToInbox: (message: MailMessageSummary) => boolean;
  shouldShowMoveToTrash: (message: MailMessageSummary) => boolean;
}) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("mailbox.title")}
      className="grid h-full min-h-0 overflow-hidden bg-background md:grid-cols-[260px_380px] lg:grid-cols-[240px_340px_minmax(0,1fr)] xl:grid-cols-[260px_380px_minmax(0,1fr)]"
    >
      <MailboxSidebar
        accounts={accounts}
        folders={folders}
        foldersState={foldersState}
        onSelectAccount={onSelectAccount}
        onSelectFolder={onSelectFolder}
        selectedAccountId={selectedAccountId}
        selectedFolderPath={selectedFolderPath}
      />
      <MessageListPanel
        folder={selectedFolder}
        isSearching={isSearching}
        messages={messages}
        messagesState={messagesState}
        onDeleteMessage={onDeleteMessage}
        onMoveMessageToInbox={onMoveMessageToInbox}
        onMoveMessageToTrash={onMoveMessageToTrash}
        onOpenMessage={onOpenMessage}
        onRefresh={onRefresh}
        pendingMessageAction={pendingMessageAction}
        searchQuery={searchQuery}
        selectedMessageId={
          readerMode.type === "message" ? readerMode.messageId : undefined
        }
        setSearchQuery={setSearchQuery}
        shouldShowMoveToInbox={shouldShowMoveToInbox}
        shouldShowMoveToTrash={shouldShowMoveToTrash}
      />
      <ReaderPanel messageState={messageState} />
    </section>
  );
}
