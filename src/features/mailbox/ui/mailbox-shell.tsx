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
import type {
  ComposeDraftState,
  LoadState,
  ReaderMode,
  SendState,
} from "./types";

export function MailboxShell({
  accounts,
  draft,
  folders,
  foldersState,
  isSearching,
  messageState,
  messages,
  messagesState,
  onCompose,
  onDraftChange,
  onOpenMessage,
  onRefresh,
  onSelectAccount,
  onSelectFolder,
  onSend,
  readerMode,
  searchQuery,
  selectedAccount,
  selectedAccountId,
  selectedFolder,
  selectedFolderPath,
  sendState,
  setSearchQuery,
}: {
  accounts: MailAccount[];
  draft: ComposeDraftState;
  folders: MailFolder[];
  foldersState: LoadState<MailFolder[]>;
  isSearching: boolean;
  messageState: LoadState<MailMessageDetail | undefined>;
  messages: MailMessageSummary[];
  messagesState: LoadState<MailMessageSummary[]>;
  onCompose: () => void;
  onDraftChange: (draft: ComposeDraftState) => void;
  onOpenMessage: (messageId: string) => void;
  onRefresh: () => void;
  onSelectAccount: (accountId: string) => void;
  onSelectFolder: (folderPath: string) => void;
  onSend: () => void;
  readerMode: ReaderMode;
  searchQuery: string;
  selectedAccount?: MailAccount;
  selectedAccountId?: string;
  selectedFolder?: MailFolder;
  selectedFolderPath?: string;
  sendState: SendState;
  setSearchQuery: (value: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("mailbox.title")}
      className="grid h-full min-h-0 overflow-hidden bg-background md:grid-cols-[260px_380px] xl:grid-cols-[260px_380px_minmax(0,1fr)]"
    >
      <MailboxSidebar
        accounts={accounts}
        folders={folders}
        foldersState={foldersState}
        onCompose={onCompose}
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
        onOpenMessage={onOpenMessage}
        onRefresh={onRefresh}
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
        onDraftChange={onDraftChange}
        onOpenCompose={onCompose}
        onSend={onSend}
        sendState={sendState}
      />
    </section>
  );
}
