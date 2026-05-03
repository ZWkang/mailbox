import { RouterContextProvider } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { vi } from "vitest";
import {
  deleteMailAccount,
  listMailAccounts,
  saveMailAccount,
  testMailAccountConnection,
} from "@/actions/mail";
import { SettingsPage } from "@/features/settings/ui/settings-page";
import "@/localization/i18n";
import { router } from "@/utils/routes";

vi.mock("@/actions/mail", () => ({
  deleteMailAccount: vi.fn(),
  listMailAccounts: vi.fn(),
  saveMailAccount: vi.fn(),
  testMailAccountConnection: vi.fn(),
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

const MAIL_ACCOUNTS_OVERVIEW_NAME = /邮箱账号.*1 个账号/;

beforeEach(async () => {
  localStorage.clear();
  vi.mocked(listMailAccounts).mockResolvedValue([account]);
  vi.mocked(saveMailAccount).mockResolvedValue(account);
  vi.mocked(testMailAccountConnection).mockResolvedValue({
    imap: { status: "connected" },
    smtp: { status: "connected" },
  });
  vi.mocked(deleteMailAccount).mockResolvedValue({ deleted: true });
  await i18n.changeLanguage("zh-CN");
  await router.navigate({ replace: true, to: "/settings" });
});

function renderSettingsPage() {
  return render(
    <RouterContextProvider router={router}>
      <SettingsPage />
    </RouterContextProvider>
  );
}

test("renders the mail account settings shell with a return link", async () => {
  renderSettingsPage();

  expect(
    screen.getByRole("heading", { level: 1, name: "邮箱账号" })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: "设置" })
  ).toBeInTheDocument();
  expect(screen.getByRole("main", { name: "邮箱账号" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "返回应用" })).toHaveAttribute(
    "href",
    "/"
  );
  expect(await screen.findByText("work@example.com")).toBeInTheDocument();
});

test("switches settings sidebar entries as clickable pages", async () => {
  const user = userEvent.setup();

  renderSettingsPage();
  await screen.findByText("work@example.com");

  await user.click(screen.getByRole("button", { name: "设置" }));

  expect(screen.getByRole("main", { name: "设置" })).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: MAIL_ACCOUNTS_OVERVIEW_NAME })
  ).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "邮箱账号" }));

  expect(screen.getByRole("main", { name: "邮箱账号" })).toBeInTheDocument();
  expect(screen.getByDisplayValue("imap.example.com")).toBeInTheDocument();
});

test("keeps the settings return action out of the macOS traffic-light drag region", async () => {
  renderSettingsPage();
  await screen.findByText("work@example.com");

  const returnLink = screen.getByRole("link", { name: "返回应用" });

  expect(returnLink.closest(".draglayer")).toBeInTheDocument();
  expect(returnLink.closest(".no-drag")).toBeInTheDocument();
  expect(returnLink.closest(".no-drag")).toHaveClass(
    "group-data-[platform=darwin]/app-shell:pl-[76px]"
  );
});

test("saves a new IMAP and SMTP account from the form", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();

  expect(
    screen.getByText(
      "按账号身份、IMAP 收信、SMTP 发信三个阶段完成本地账号配置。"
    )
  ).toBeInTheDocument();
  await user.type(screen.getByLabelText("显示名称"), "Work");
  await user.type(screen.getByLabelText("邮箱地址"), "work@example.com");
  const hosts = screen.getAllByLabelText("服务器");
  const usernames = screen.getAllByLabelText("用户名");
  const passwords = screen.getAllByLabelText("密码 / App password");

  await user.type(hosts[0], "imap.example.com");
  await user.type(usernames[0], "work@example.com");
  await user.type(passwords[0], "imap-secret");
  await user.type(hosts[1], "smtp.example.com");
  await user.type(usernames[1], "work@example.com");
  await user.type(passwords[1], "smtp-secret");
  await user.click(screen.getByRole("button", { name: "保存账号" }));

  await waitFor(() => {
    expect(saveMailAccount).toHaveBeenCalledWith({
      displayName: "Work",
      emailAddress: "work@example.com",
      id: undefined,
      imap: {
        host: "imap.example.com",
        password: "imap-secret",
        port: 993,
        secure: true,
        username: "work@example.com",
      },
      smtp: {
        host: "smtp.example.com",
        password: "smtp-secret",
        port: 465,
        secure: true,
        username: "work@example.com",
      },
    });
  });
});

test("tests the current account connection without exposing saved passwords", async () => {
  const user = userEvent.setup();

  renderSettingsPage();

  await screen.findByDisplayValue("imap.example.com");
  await user.click(screen.getByRole("button", { name: "测试连接" }));

  await waitFor(() => {
    expect(testMailAccountConnection).toHaveBeenCalledWith({
      displayName: "Work",
      emailAddress: "work@example.com",
      id: "account-1",
      imap: {
        host: "imap.example.com",
        password: undefined,
        port: 993,
        secure: true,
        username: "work@example.com",
      },
      smtp: {
        host: "smtp.example.com",
        password: undefined,
        port: 465,
        secure: true,
        username: "work@example.com",
      },
    });
  });
});
