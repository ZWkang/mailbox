import { RouterContextProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { vi } from "vitest";
import {
  deleteMailMessage,
  downloadMailAttachment,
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
import { MailboxPage } from "@/features/mailbox/ui/mailbox-page";
import { MessageListPanel } from "@/features/mailbox/ui/message-list-panel";
import { ReaderPanel } from "@/features/mailbox/ui/reader-panel";
import "@/localization/i18n";
import { router } from "@/utils/routes";

vi.mock("@/actions/mail", () => ({
  deleteMailMessage: vi.fn(),
  downloadMailAttachment: vi.fn(),
  getMailMessage: vi.fn(),
  listCachedMailMessages: vi.fn(),
  listMailAccounts: vi.fn(),
  listMailFolders: vi.fn(),
  markMailMessageRead: vi.fn(),
  moveMailMessageToInbox: vi.fn(),
  moveMailMessageToTrash: vi.fn(),
  searchMailMessages: vi.fn(),
  syncMailFolder: vi.fn(),
}));

const account = {
  displayName: "Work",
  emailAddress: "work@example.com",
  hasOAuthRefreshCredential: true,
  hasPasswordCredential: true,
  id: "account-1",
  imap: {
    host: "outlook.office365.com",
    port: 993,
    secure: true,
    username: "work@example.com",
  },
  incomingAuth: "xoauth2" as const,
  provider: "hotmail" as const,
};

const folder = {
  accountId: account.id,
  hasSynced: true,
  name: "INBOX",
  path: "INBOX",
  specialUse: "\\Inbox",
  totalCount: 1,
  unreadCount: 1,
};

const trashFolder = {
  accountId: account.id,
  hasSynced: true,
  name: "Deleted",
  path: "Deleted",
  specialUse: "\\Trash",
  totalCount: 7,
  unreadCount: 0,
};

const hiddenFolder = {
  accountId: account.id,
  hasSynced: true,
  name: "Clients",
  path: "Clients",
  specialUse: undefined,
  totalCount: 1,
  unreadCount: 1,
};

const message = {
  accountId: account.id,
  attachments: [],
  date: "2026-05-03T10:00:00.000Z",
  flags: [],
  folderPath: "INBOX",
  from: [{ address: "alice@example.com", name: "Alice" }],
  hasAttachments: false,
  id: "mail:message-1",
  preview: "Project body preview",
  starred: false,
  subject: "Project update",
  to: [{ address: "work@example.com", name: "Work" }],
  uid: 7,
  uidValidity: "42",
  unread: true,
};

const trashMessage = {
  ...message,
  folderPath: "Deleted",
  id: "mail:message-2",
  preview: "Deleted body preview",
  subject: "Deleted update",
  unread: false,
};

beforeEach(async () => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(listMailAccounts).mockResolvedValue([account]);
  vi.mocked(listMailFolders).mockResolvedValue([folder]);
  vi.mocked(listCachedMailMessages).mockResolvedValue([message]);
  vi.mocked(syncMailFolder).mockResolvedValue([message]);
  vi.mocked(searchMailMessages).mockResolvedValue([
    {
      ...message,
      accountDisplayName: "Work",
      folderName: "INBOX",
    },
  ]);
  vi.mocked(getMailMessage).mockImplementation((messageId) => {
    const selectedMessage =
      messageId === trashMessage.id ? trashMessage : message;
    return Promise.resolve({
      ...selectedMessage,
      bodyText:
        messageId === trashMessage.id
          ? "Detailed deleted body."
          : "Detailed IMAP body.",
    });
  });
  vi.mocked(markMailMessageRead).mockImplementation(({ messageId }) => {
    const selectedMessage =
      messageId === trashMessage.id ? trashMessage : message;
    return Promise.resolve({
      ...selectedMessage,
      bodyText:
        messageId === trashMessage.id
          ? "Detailed deleted body."
          : "Detailed IMAP body.",
      flags: selectedMessage.flags.includes("\\Seen")
        ? selectedMessage.flags
        : [...selectedMessage.flags, "\\Seen"],
      unread: false,
    });
  });
  vi.mocked(downloadMailAttachment).mockResolvedValue({
    filePath: "/tmp/notes.txt",
    status: "saved",
  });
  vi.mocked(moveMailMessageToTrash).mockResolvedValue({
    accountId: account.id,
    destinationFolderPath: "Deleted",
    messageId: message.id,
    sourceFolderPath: "INBOX",
    wasUnread: false,
  });
  vi.mocked(moveMailMessageToInbox).mockResolvedValue({
    accountId: account.id,
    destinationFolderPath: "INBOX",
    messageId: trashMessage.id,
    sourceFolderPath: "Deleted",
    wasUnread: false,
  });
  vi.mocked(deleteMailMessage).mockResolvedValue({
    accountId: account.id,
    messageId: message.id,
    sourceFolderPath: "INBOX",
    wasUnread: false,
  });
  await i18n.changeLanguage("zh-CN");
  await router.navigate({ replace: true, to: "/" });
});

function renderMailboxPage() {
  return render(
    <RouterContextProvider router={router}>
      <MailboxPage />
    </RouterContextProvider>
  );
}

function getMessageRow(subject: string): HTMLButtonElement {
  const row = screen.getAllByText(subject)[0].closest("button");
  if (!row) {
    throw new Error(`Message row not found: ${subject}`);
  }

  return row;
}

function createDeferred<T>() {
  let reject!: (reason?: unknown) => void;
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, reject, resolve };
}

test("shows an explicit account setup empty state when no accounts exist", async () => {
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderMailboxPage();

  expect(
    await screen.findByRole("heading", { name: "还没有邮箱账号" })
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "配置邮箱账号" })).toHaveAttribute(
    "href",
    "/settings"
  );
});

test("loads folders, reads cached messages, and renders the selected message body", async () => {
  renderMailboxPage();

  expect(await screen.findByText("Work")).toBeInTheDocument();
  expect(await screen.findByText("Project update")).toBeInTheDocument();
  expect(await screen.findByText("Detailed IMAP body.")).toBeInTheDocument();
  expect(await screen.findByText("1 封邮件")).toBeInTheDocument();
  expect(listMailFolders).toHaveBeenCalledWith({ accountId: account.id });
  expect(listCachedMailMessages).toHaveBeenCalledWith({
    accountId: account.id,
    folderPath: "INBOX",
    limit: 50,
  });
  expect(syncMailFolder).not.toHaveBeenCalled();
  expect(getMailMessage).toHaveBeenCalledWith("mail:message-1");
  expect(markMailMessageRead).toHaveBeenCalledWith({
    messageId: "mail:message-1",
  });
});

test("moves a message to trash from the right-click menu", async () => {
  const user = userEvent.setup();
  const moveResult = {
    accountId: account.id,
    destinationFolderPath: "Deleted",
    messageId: message.id,
    sourceFolderPath: "INBOX",
    wasUnread: false,
  };
  const moveDeferred =
    createDeferred<Awaited<ReturnType<typeof moveMailMessageToTrash>>>();
  vi.mocked(listMailFolders).mockResolvedValue([folder, trashFolder]);
  vi.mocked(moveMailMessageToTrash).mockReturnValue(moveDeferred.promise);

  renderMailboxPage();

  expect(await screen.findByText("Detailed IMAP body.")).toBeInTheDocument();
  fireEvent.contextMenu(getMessageRow("Project update"));

  await user.click(screen.getByRole("menuitem", { name: "移到垃圾箱" }));

  expect(screen.getByText("移动中…")).toBeInTheDocument();
  expect(getMessageRow("Project update")).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("选择一封邮件查看内容。")).toBeInTheDocument();
  moveDeferred.resolve(moveResult);

  await waitFor(() => {
    expect(moveMailMessageToTrash).toHaveBeenCalledWith({
      messageId: message.id,
    });
  });
  expect(screen.queryByText("Project update")).not.toBeInTheDocument();
  expect(screen.getByText("选择一封邮件查看内容。")).toBeInTheDocument();
});

test("resyncs trash before rendering messages moved there locally", async () => {
  const user = userEvent.setup();
  const moveResult = {
    accountId: account.id,
    destinationFolderPath: "Deleted",
    messageId: message.id,
    sourceFolderPath: "INBOX",
    wasUnread: false,
  };
  vi.mocked(listMailFolders).mockResolvedValue([folder, trashFolder]);
  let cachedTrashMessages: (typeof trashMessage)[] = [];
  vi.mocked(listCachedMailMessages).mockImplementation(async (input) =>
    input.folderPath === "Deleted" ? cachedTrashMessages : [message]
  );
  vi.mocked(syncMailFolder).mockImplementation((input) => {
    if (input.folderPath === "Deleted") {
      cachedTrashMessages = [trashMessage];
      return Promise.resolve(cachedTrashMessages);
    }

    return Promise.resolve([message]);
  });
  vi.mocked(getMailMessage).mockImplementation((messageId) => {
    const selectedMessage =
      messageId === trashMessage.id ? trashMessage : message;
    return Promise.resolve({
      ...selectedMessage,
      bodyHtml:
        messageId === trashMessage.id
          ? "<p>Detailed <strong>deleted</strong> body.</p>"
          : undefined,
      bodyText:
        messageId === trashMessage.id
          ? "Detailed deleted body."
          : "Detailed IMAP body.",
    });
  });
  vi.mocked(moveMailMessageToTrash).mockResolvedValue(moveResult);

  renderMailboxPage();

  expect(await screen.findByText("Detailed IMAP body.")).toBeInTheDocument();
  fireEvent.contextMenu(getMessageRow("Project update"));

  await user.click(screen.getByRole("menuitem", { name: "移到垃圾箱" }));

  await waitFor(() => {
    expect(moveMailMessageToTrash).toHaveBeenCalledWith({
      messageId: message.id,
    });
  });

  await user.click(screen.getByRole("button", { name: "垃圾箱" }));

  await waitFor(() => {
    expect(syncMailFolder).toHaveBeenCalledWith({
      accountId: account.id,
      folderPath: "Deleted",
      limit: 50,
    });
  });
  expect(await screen.findByTitle("邮件原文正文")).toBeInTheDocument();
  const readingModeSwitch = screen.getByRole("switch", {
    name: "切换原文阅读模式",
  });
  expect(readingModeSwitch).toHaveAttribute("aria-checked", "true");

  await user.click(readingModeSwitch);

  expect(await screen.findByText("Detailed deleted body.")).toBeInTheDocument();
});

test("moves a trash message back to inbox from the right-click menu", async () => {
  const user = userEvent.setup();
  const moveResult = {
    accountId: account.id,
    destinationFolderPath: "INBOX",
    messageId: trashMessage.id,
    sourceFolderPath: "Deleted",
    wasUnread: false,
  };
  const moveDeferred =
    createDeferred<Awaited<ReturnType<typeof moveMailMessageToInbox>>>();
  vi.mocked(listMailFolders).mockResolvedValue([folder, trashFolder]);
  vi.mocked(listCachedMailMessages).mockImplementation(async (input) =>
    input.folderPath === "Deleted" ? [trashMessage] : [message]
  );
  vi.mocked(moveMailMessageToInbox).mockReturnValue(moveDeferred.promise);

  renderMailboxPage();

  expect(await screen.findByText("Project update")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "垃圾箱" }));

  await waitFor(() => {
    expect(screen.getAllByText("Deleted update")).toHaveLength(2);
  });
  fireEvent.contextMenu(getMessageRow("Deleted update"));

  await user.click(screen.getByRole("menuitem", { name: "移到收件箱" }));

  expect(screen.getByText("移动中…")).toBeInTheDocument();
  expect(getMessageRow("Deleted update")).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("选择一封邮件查看内容。")).toBeInTheDocument();
  moveDeferred.resolve(moveResult);

  await waitFor(() => {
    expect(moveMailMessageToInbox).toHaveBeenCalledWith({
      messageId: trashMessage.id,
    });
  });
  expect(screen.queryByText("Deleted update")).not.toBeInTheDocument();
  expect(screen.getByText("选择一封邮件查看内容。")).toBeInTheDocument();
});

test("requires confirmation before deleting a message from the right-click menu", async () => {
  const user = userEvent.setup();
  const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

  renderMailboxPage();

  expect(await screen.findByText("Detailed IMAP body.")).toBeInTheDocument();
  fireEvent.contextMenu(getMessageRow("Project update"));

  await user.click(screen.getByRole("menuitem", { name: "删除" }));

  expect(confirmSpy).toHaveBeenCalledWith(
    "确认删除这封邮件？这个操作会从当前文件夹永久删除邮件。"
  );
  expect(deleteMailMessage).not.toHaveBeenCalled();

  confirmSpy.mockReturnValue(true);
  fireEvent.contextMenu(getMessageRow("Project update"));

  await user.click(screen.getByRole("menuitem", { name: "删除" }));

  await waitFor(() => {
    expect(deleteMailMessage).toHaveBeenCalledWith({
      messageId: message.id,
    });
  });
  expect(screen.queryByText("Project update")).not.toBeInTheDocument();
  confirmSpy.mockRestore();
});

test("shows the reader pane at the default desktop window width", async () => {
  renderMailboxPage();

  const body = await screen.findByText("Detailed IMAP body.");
  const readerPane = body.closest("section");

  expect(readerPane).toHaveClass("lg:flex");
  expect(readerPane).not.toHaveClass("xl:flex");
});

test("does not sync mail again when switching folders until refresh is clicked", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailFolders).mockResolvedValue([
    folder,
    hiddenFolder,
    trashFolder,
  ]);
  vi.mocked(listCachedMailMessages).mockImplementation(async (input) =>
    input.folderPath === "Deleted" ? [trashMessage] : [message]
  );

  renderMailboxPage();

  expect(await screen.findByText("Project update")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Clients" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "垃圾箱" })).toBeInTheDocument();
  expect(await screen.findByText("7")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "垃圾箱" }));

  await waitFor(() => {
    expect(screen.getAllByText("Deleted update")).toHaveLength(2);
  });
  expect(syncMailFolder).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "同步" }));

  await waitFor(() => {
    expect(syncMailFolder).toHaveBeenCalledWith({
      accountId: account.id,
      folderPath: "Deleted",
      limit: 50,
    });
  });
});

test("syncs a folder once when it has no sync state", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailFolders).mockResolvedValue([
    folder,
    { ...trashFolder, hasSynced: false, totalCount: 0 },
  ]);
  vi.mocked(listCachedMailMessages).mockImplementation(async (input) =>
    input.folderPath === "Deleted" ? [trashMessage] : [message]
  );
  vi.mocked(syncMailFolder).mockImplementation(async (input) =>
    input.folderPath === "Deleted" ? [trashMessage] : [message]
  );

  renderMailboxPage();

  expect(await screen.findByText("Project update")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "垃圾箱" }));

  await waitFor(() => {
    expect(syncMailFolder).toHaveBeenCalledWith({
      accountId: account.id,
      folderPath: "Deleted",
      limit: 50,
    });
  });
  expect(await screen.findByText("Detailed deleted body.")).toBeInTheDocument();
});

test("searches locally synced mail through the global search action", async () => {
  const user = userEvent.setup();
  renderMailboxPage();

  await user.type(await screen.findByLabelText("搜索邮件"), "Project");

  await waitFor(() => {
    expect(searchMailMessages).toHaveBeenCalledWith({
      limit: 50,
      query: "Project",
    });
  });
  expect(await screen.findByText("Work / INBOX")).toBeInTheDocument();
});

test("centers the message loading state with a loading animation", () => {
  render(<ReaderPanel messageState={{ status: "loading" }} />);

  const status = screen.getByRole("status");

  expect(status).toHaveClass("items-center", "justify-center", "flex-1");
  expect(screen.getByText("正在读取邮件…")).toBeInTheDocument();
  expect(
    document.querySelector("[data-loading-animation]")
  ).toBeInTheDocument();
});

test("renders html message bodies and downloads attachments from the reader", async () => {
  const user = userEvent.setup();

  render(
    <ReaderPanel
      messageState={{
        data: {
          ...message,
          attachments: [
            {
              contentType: "text/plain",
              filePath: "/cache/notes.txt",
              id: "attachment-1",
              name: "notes.txt",
              size: 1536,
            },
          ],
          bodyHtml: "<p>Hello <strong>HTML</strong> body.</p>",
          bodyText: "Hello HTML body.",
          hasAttachments: true,
        },
        status: "success",
      }}
    />
  );

  expect(screen.getByTitle("邮件原文正文")).toBeInTheDocument();
  const readingModeSwitch = screen.getByRole("switch", {
    name: "切换原文阅读模式",
  });

  expect(readingModeSwitch).toHaveAttribute("aria-checked", "true");

  await user.click(readingModeSwitch);

  expect(screen.getByText("Hello HTML body.")).toBeInTheDocument();
  expect(readingModeSwitch).toHaveAttribute("aria-checked", "false");

  await user.click(readingModeSwitch);

  expect(readingModeSwitch).toHaveAttribute("aria-checked", "true");
  expect(screen.getByTitle("邮件原文正文")).toBeInTheDocument();
  expect(screen.getByText("notes.txt")).toBeInTheDocument();
  expect(screen.getByText("1.5 KB")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "下载附件" }));

  expect(downloadMailAttachment).toHaveBeenCalledWith({
    attachmentId: "attachment-1",
    messageId: message.id,
  });
  expect(await screen.findByRole("button", { name: "下载附件" })).toBeEnabled();
});

test("uses different subject colors for unread and read messages", () => {
  render(
    <MessageListPanel
      folder={folder}
      isSearching={false}
      messages={[message, trashMessage]}
      messagesState={{ data: [message, trashMessage], status: "success" }}
      onDeleteMessage={vi.fn()}
      onMoveMessageToInbox={vi.fn()}
      onMoveMessageToTrash={vi.fn()}
      onOpenMessage={vi.fn()}
      onRefresh={vi.fn()}
      searchQuery=""
      setSearchQuery={vi.fn()}
      shouldShowMoveToInbox={() => false}
      shouldShowMoveToTrash={() => true}
    />
  );

  expect(screen.getByText("Project update")).toHaveClass("text-foreground");
  expect(screen.getByText("Deleted update")).toHaveClass(
    "text-muted-foreground"
  );
});
