import { RouterContextProvider } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { vi } from "vitest";
import {
  getMailMessage,
  listMailAccounts,
  listMailFolders,
  searchMailMessages,
  sendMailMessage,
  syncMailFolder,
} from "@/actions/mail";
import { MailboxPage } from "@/features/mailbox/ui/mailbox-page";
import "@/localization/i18n";
import { router } from "@/utils/routes";

vi.mock("@/actions/mail", () => ({
  getMailMessage: vi.fn(),
  listMailAccounts: vi.fn(),
  listMailFolders: vi.fn(),
  searchMailMessages: vi.fn(),
  sendMailMessage: vi.fn(),
  syncMailFolder: vi.fn(),
}));

const account = {
  displayName: "Work",
  emailAddress: "work@example.com",
  hasImapPassword: true,
  hasSmtpPassword: true,
  id: "account-1",
  imap: {
    host: "imap.example.com",
    port: 993,
    secure: true,
    username: "work@example.com",
  },
  smtp: {
    host: "smtp.example.com",
    port: 465,
    secure: true,
    username: "work@example.com",
  },
};

const folder = {
  accountId: account.id,
  name: "INBOX",
  path: "INBOX",
  specialUse: "\\Inbox",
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

beforeEach(async () => {
  localStorage.clear();
  vi.mocked(listMailAccounts).mockResolvedValue([account]);
  vi.mocked(listMailFolders).mockResolvedValue([folder]);
  vi.mocked(syncMailFolder).mockResolvedValue([message]);
  vi.mocked(searchMailMessages).mockResolvedValue([
    {
      ...message,
      accountDisplayName: "Work",
      folderName: "INBOX",
    },
  ]);
  vi.mocked(getMailMessage).mockResolvedValue({
    ...message,
    bodyText: "Detailed IMAP body.",
  });
  vi.mocked(sendMailMessage).mockResolvedValue({
    accepted: ["bob@example.com"],
    append: {
      folderPath: "Sent",
      status: "appended",
      uid: 9,
      uidValidity: "43",
    },
    messageId: "<sent@example.com>",
    rejected: [],
    response: "250 ok",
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

test("loads folders, syncs messages, and renders the selected message body", async () => {
  renderMailboxPage();

  expect(await screen.findByText("Work")).toBeInTheDocument();
  expect(await screen.findByText("Project update")).toBeInTheDocument();
  expect(await screen.findByText("Detailed IMAP body.")).toBeInTheDocument();
  expect(listMailFolders).toHaveBeenCalledWith({ accountId: account.id });
  expect(syncMailFolder).toHaveBeenCalledWith({
    accountId: account.id,
    folderPath: "INBOX",
    limit: 50,
  });
  expect(getMailMessage).toHaveBeenCalledWith("mail:message-1");
});

test("sends a compose draft through the mail action", async () => {
  const user = userEvent.setup();
  renderMailboxPage();

  await user.click(await screen.findByRole("button", { name: "撰写" }));
  await user.type(screen.getByLabelText("收件人"), "bob@example.com");
  await user.type(screen.getByLabelText("主题"), "Hello");
  await user.type(screen.getByLabelText("正文"), "Body");
  await user.click(screen.getByRole("button", { name: "发送" }));

  await waitFor(() => {
    expect(sendMailMessage).toHaveBeenCalledWith({
      accountId: account.id,
      body: "Body",
      subject: "Hello",
      to: "bob@example.com",
    });
  });
  expect(await screen.findByText("邮件已发送。")).toBeInTheDocument();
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
