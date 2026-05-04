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
import type {
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
} from "@/ipc/mail/schemas";
import { MailboxShell } from "./mailbox-shell";
import {
  MailboxEmptyState,
  MailboxFailure,
  MailboxLoading,
} from "./mailbox-state";
import {
  type ComposeDraftState,
  EMPTY_DRAFT,
  type LoadState,
  type ReaderMode,
  type SendState,
  SYNC_LIMIT,
} from "./types";
import { getErrorMessage, pickDefaultFolder } from "./utils";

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
    <MailboxShell
      accounts={accounts}
      draft={draft}
      folders={folders}
      foldersState={foldersState}
      isSearching={isSearching}
      messageState={messageState}
      messages={visibleMessages}
      messagesState={visibleMessagesState}
      onCompose={() => setReaderMode({ type: "compose" })}
      onDraftChange={setDraft}
      onOpenMessage={(messageId) =>
        setReaderMode({ messageId, type: "message" })
      }
      onRefresh={() => setRefreshKey((value) => value + 1)}
      onSelectAccount={setSelectedAccountId}
      onSelectFolder={setSelectedFolderPath}
      onSend={sendDraft}
      readerMode={readerMode}
      searchQuery={searchQuery}
      selectedAccount={selectedAccount}
      selectedAccountId={selectedAccountId}
      selectedFolder={selectedFolder}
      selectedFolderPath={selectedFolderPath}
      sendState={sendState}
      setSearchQuery={setSearchQuery}
    />
  );
}
