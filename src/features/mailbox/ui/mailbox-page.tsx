import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  deleteMailMessage,
  getMailMessage,
  listCachedMailMessages,
  listMailAccounts,
  listMailFolders,
  markMailMessageRead,
  moveMailMessageToInbox,
  moveMailMessageToTrash,
  searchMailMessages,
  syncMailFolder,
} from "@/actions/mail";
import type {
  DeleteMailMessageOutput,
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  MoveMailMessageToInboxOutput,
  MoveMailMessageToTrashOutput,
} from "@/ipc/mail/schemas";
import { MailboxShell } from "./mailbox-shell";
import {
  MailboxEmptyState,
  MailboxFailure,
  MailboxLoading,
} from "./mailbox-state";
import {
  type LoadState,
  type MessagePendingAction,
  type ReaderMode,
  SYNC_LIMIT,
} from "./types";
import {
  getErrorMessage,
  isTrashFolderPath,
  isTrashMailboxFolder,
  isVisibleMailboxFolder,
  pickDefaultFolder,
} from "./utils";

interface RefreshRequest {
  accountId: string;
  folderPath: string;
  sequence: number;
}

function nextReaderMode(
  current: ReaderMode,
  items: MailMessageSummary[]
): ReaderMode {
  if (
    current.type === "message" &&
    current.messageId &&
    items.some((message) => message.id === current.messageId)
  ) {
    return current;
  }

  return { messageId: items[0]?.id, type: "message" };
}

function markFolderAsSynced(
  state: LoadState<MailFolder[]>,
  folderPath: string
): LoadState<MailFolder[]> {
  if (state.status !== "success") {
    return state;
  }

  return {
    data: state.data.map((folder) =>
      folder.path === folderPath ? { ...folder, hasSynced: true } : folder
    ),
    status: "success",
  };
}

function addSeenFlag(flags: string[]): string[] {
  return flags.includes("\\Seen") ? flags : [...flags, "\\Seen"];
}

function markMessageAsReadInList(
  state: LoadState<MailMessageSummary[]>,
  messageId: string
): LoadState<MailMessageSummary[]> {
  if (state.status !== "success") {
    return state;
  }

  return {
    data: state.data.map((message) =>
      message.id === messageId
        ? { ...message, flags: addSeenFlag(message.flags), unread: false }
        : message
    ),
    status: "success",
  };
}

function markFolderMessageAsRead(
  state: LoadState<MailFolder[]>,
  folderPath: string
): LoadState<MailFolder[]> {
  if (state.status !== "success") {
    return state;
  }

  return {
    data: state.data.map((folder) =>
      folder.path === folderPath
        ? { ...folder, unreadCount: Math.max(0, folder.unreadCount - 1) }
        : folder
    ),
    status: "success",
  };
}

type MessageDispositionOutput =
  | DeleteMailMessageOutput
  | MoveMailMessageToInboxOutput
  | MoveMailMessageToTrashOutput;

function removeMessageFromList(
  state: LoadState<MailMessageSummary[]>,
  messageId: string
): LoadState<MailMessageSummary[]> {
  if (state.status !== "success") {
    return state;
  }

  return {
    data: state.data.filter((message) => message.id !== messageId),
    status: "success",
  };
}

function updateFolderMessageCounts(
  state: LoadState<MailFolder[]>,
  result: MessageDispositionOutput
): LoadState<MailFolder[]> {
  if (state.status !== "success") {
    return state;
  }

  const destinationFolderPath =
    "destinationFolderPath" in result
      ? result.destinationFolderPath
      : undefined;

  return {
    data: state.data.map((folder) => {
      if (folder.path === result.sourceFolderPath) {
        return {
          ...folder,
          totalCount: Math.max(0, folder.totalCount - 1),
          unreadCount: result.wasUnread
            ? Math.max(0, folder.unreadCount - 1)
            : folder.unreadCount,
        };
      }

      if (destinationFolderPath && folder.path === destinationFolderPath) {
        return {
          ...folder,
          hasSynced: false,
          totalCount: folder.totalCount + 1,
          unreadCount: folder.unreadCount + (result.wasUnread ? 1 : 0),
        };
      }

      return folder;
    }),
    status: "success",
  };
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
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshRequest, setRefreshRequest] = useState<RefreshRequest>();
  const [pendingMessageAction, setPendingMessageAction] =
    useState<MessagePendingAction>();
  const selectedScopeRef = useRef<{
    accountId?: string;
    folderPath?: string;
  }>({});

  const accounts = accountsState.status === "success" ? accountsState.data : [];
  const folders = foldersState.status === "success" ? foldersState.data : [];
  const selectedFolder = folders.find(
    (folder) => folder.path === selectedFolderPath
  );
  const hasSelectedFolder = Boolean(selectedFolder);
  const selectedFolderHasSynced = selectedFolder?.hasSynced ?? false;
  const messages = messagesState.status === "success" ? messagesState.data : [];
  const isSearching = searchQuery.trim().length > 0;
  const visibleMessages =
    isSearching && searchState.status === "success"
      ? searchState.data
      : messages;
  const visibleMessagesState = isSearching ? searchState : messagesState;

  selectedScopeRef.current = {
    accountId: selectedAccountId,
    folderPath: selectedFolderPath,
  };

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

        const visibleFolders = items.filter(isVisibleMailboxFolder);
        setFoldersState({ data: visibleFolders, status: "success" });
        setSelectedFolderPath((current) =>
          current && visibleFolders.some((folder) => folder.path === current)
            ? current
            : pickDefaultFolder(visibleFolders)?.path
        );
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
    if (!(selectedAccountId && selectedFolderPath && hasSelectedFolder)) {
      setMessagesState({ status: "idle" });
      setReaderMode({ type: "message" });
      return;
    }

    let active = true;
    const shouldSyncFolder = !selectedFolderHasSynced;
    const request = {
      accountId: selectedAccountId,
      folderPath: selectedFolderPath,
      limit: SYNC_LIMIT,
    };

    setMessagesState({ status: "loading" });
    setMessageState({ status: "idle" });
    (shouldSyncFolder
      ? syncMailFolder(request)
      : listCachedMailMessages(request)
    )
      .then((items) => {
        if (!active) {
          return;
        }

        if (shouldSyncFolder) {
          setFoldersState((current) =>
            markFolderAsSynced(current, selectedFolderPath)
          );
        }
        setMessagesState({ data: items, status: "success" });
        setReaderMode((current) => nextReaderMode(current, items));
      })
      .catch((error: unknown) => {
        if (active) {
          setMessagesState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    selectedAccountId,
    hasSelectedFolder,
    selectedFolderHasSynced,
    selectedFolderPath,
  ]);

  useEffect(() => {
    if (!refreshRequest) {
      return;
    }

    let active = true;
    const request = refreshRequest;

    setMessagesState({ status: "loading" });
    setMessageState({ status: "idle" });
    syncMailFolder({
      accountId: request.accountId,
      folderPath: request.folderPath,
      limit: SYNC_LIMIT,
    })
      .then((items) => {
        const selectedScope = selectedScopeRef.current;
        if (
          !(
            active &&
            selectedScope.accountId === request.accountId &&
            selectedScope.folderPath === request.folderPath
          )
        ) {
          return;
        }

        setFoldersState((current) =>
          markFolderAsSynced(current, request.folderPath)
        );
        setMessagesState({ data: items, status: "success" });
        setReaderMode((current) => nextReaderMode(current, items));
      })
      .catch((error: unknown) => {
        const selectedScope = selectedScopeRef.current;
        if (
          active &&
          selectedScope.accountId === request.accountId &&
          selectedScope.folderPath === request.folderPath
        ) {
          setMessagesState({
            error: getErrorMessage(error),
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [refreshRequest]);

  useEffect(() => {
    if (!(readerMode.type === "message" && readerMode.messageId)) {
      setMessageState({ status: "idle" });
      return;
    }

    let active = true;

    setMessageState({ status: "loading" });
    getMailMessage(readerMode.messageId)
      .then(async (message) => {
        if (!active) {
          return;
        }

        if (!message.unread) {
          setMessageState({ data: message, status: "success" });
          return;
        }

        const readMessage = await markMailMessageRead({
          messageId: message.id,
        });
        if (active) {
          setMessageState({ data: readMessage, status: "success" });
          setMessagesState((current) =>
            markMessageAsReadInList(current, readMessage.id)
          );
          setSearchState((current) =>
            markMessageAsReadInList(current, readMessage.id)
          );
          setFoldersState((current) =>
            markFolderMessageAsRead(current, readMessage.folderPath)
          );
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

  function applyMessageDisposition(result: MessageDispositionOutput) {
    setMessagesState((current) =>
      removeMessageFromList(current, result.messageId)
    );
    setSearchState((current) =>
      removeMessageFromList(current, result.messageId)
    );
    setFoldersState((current) => updateFolderMessageCounts(current, result));
    setReaderMode((current) =>
      current.type === "message" && current.messageId === result.messageId
        ? { type: "message" }
        : current
    );
    setMessageState((current) =>
      current.status === "success" && current.data?.id === result.messageId
        ? { status: "idle" }
        : current
    );
  }

  function setVisibleMessagesError(error: unknown) {
    const next = {
      error: getErrorMessage(error),
      status: "error" as const,
    };

    if (isSearching) {
      setSearchState(next);
      return;
    }

    setMessagesState(next);
  }

  function canMoveMessageToTrash(message: MailMessageSummary): boolean {
    const messageFolder = folders.find(
      (folder) => folder.path === message.folderPath
    );

    return messageFolder
      ? !isTrashMailboxFolder(messageFolder)
      : !isTrashFolderPath(message.folderPath);
  }

  function canMoveMessageToInbox(message: MailMessageSummary): boolean {
    const messageFolder = folders.find(
      (folder) => folder.path === message.folderPath
    );

    return messageFolder
      ? isTrashMailboxFolder(messageFolder)
      : isTrashFolderPath(message.folderPath);
  }

  function startMessageAction(action: MessagePendingAction) {
    setPendingMessageAction(action);

    if (
      readerMode.type === "message" &&
      readerMode.messageId === action.messageId
    ) {
      setReaderMode({ type: "message" });
      setMessageState({ status: "idle" });
    }
  }

  function finishMessageAction(action: MessagePendingAction) {
    setPendingMessageAction((current) =>
      current?.messageId === action.messageId && current.type === action.type
        ? undefined
        : current
    );
  }

  function handleMoveMessageToTrash(messageId: string) {
    const action: MessagePendingAction = {
      messageId,
      type: "moveToTrash",
    };
    startMessageAction(action);
    moveMailMessageToTrash({ messageId })
      .then(applyMessageDisposition)
      .catch(setVisibleMessagesError)
      .finally(() => finishMessageAction(action));
  }

  function handleMoveMessageToInbox(messageId: string) {
    const action: MessagePendingAction = {
      messageId,
      type: "moveToInbox",
    };
    startMessageAction(action);
    moveMailMessageToInbox({ messageId })
      .then(applyMessageDisposition)
      .catch(setVisibleMessagesError)
      .finally(() => finishMessageAction(action));
  }

  function handleDeleteMessage(messageId: string) {
    // biome-ignore lint/suspicious/noAlert: destructive delete is explicitly confirmed until the mailbox dialog layer exists.
    if (!window.confirm(t("mailbox.confirmDeleteMessage"))) {
      return;
    }

    const action: MessagePendingAction = {
      messageId,
      type: "delete",
    };
    startMessageAction(action);
    deleteMailMessage({ messageId })
      .then(applyMessageDisposition)
      .catch(setVisibleMessagesError)
      .finally(() => finishMessageAction(action));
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
    <MailboxShell
      accounts={accounts}
      folders={folders}
      foldersState={foldersState}
      isSearching={isSearching}
      messageState={messageState}
      messages={visibleMessages}
      messagesState={visibleMessagesState}
      onDeleteMessage={handleDeleteMessage}
      onMoveMessageToInbox={handleMoveMessageToInbox}
      onMoveMessageToTrash={handleMoveMessageToTrash}
      onOpenMessage={(messageId) =>
        setReaderMode({ messageId, type: "message" })
      }
      onRefresh={() => {
        if (!(selectedAccountId && selectedFolderPath)) {
          return;
        }

        setRefreshRequest((current) => ({
          accountId: selectedAccountId,
          folderPath: selectedFolderPath,
          sequence: (current?.sequence ?? 0) + 1,
        }));
      }}
      onSelectAccount={setSelectedAccountId}
      onSelectFolder={setSelectedFolderPath}
      pendingMessageAction={pendingMessageAction}
      readerMode={readerMode}
      searchQuery={searchQuery}
      selectedAccountId={selectedAccountId}
      selectedFolder={selectedFolder}
      selectedFolderPath={selectedFolderPath}
      setSearchQuery={setSearchQuery}
      shouldShowMoveToInbox={canMoveMessageToInbox}
      shouldShowMoveToTrash={canMoveMessageToTrash}
    />
  );
}
