import { RouterContextProvider } from "@tanstack/react-router";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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

const JSON_PARSE_ERROR_PATTERN = /Expected|Unexpected/;
const INVALID_EMAIL_PATTERN = /Invalid email address/;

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

async function openMailAccounts(user: ReturnType<typeof userEvent.setup>) {
  const sidebar = screen.getByRole("complementary", { name: "设置" });
  await user.click(within(sidebar).getByRole("button", { name: "邮箱账号" }));
}

test("renders the mail account settings shell with a return link", async () => {
  renderSettingsPage();

  expect(
    screen.getByRole("heading", { level: 1, name: "常规" })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: "设置" })
  ).toBeInTheDocument();
  expect(screen.getByRole("main", { name: "常规" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "返回应用" })).toHaveAttribute(
    "href",
    "/"
  );
  expect(await screen.findByText("1 个账号")).toBeInTheDocument();
  expect(screen.getByText("IMAP + SMTP")).toBeInTheDocument();
});

test("switches settings sidebar entries as clickable pages", async () => {
  const user = userEvent.setup();

  renderSettingsPage();
  await screen.findByText("1 个账号");

  expect(
    screen.getByRole("heading", { level: 1, name: "常规" })
  ).toBeInTheDocument();
  expect(screen.getByText("邮件协议")).toBeInTheDocument();

  await openMailAccounts(user);

  expect(screen.getByRole("main", { name: "邮箱账号" })).toBeInTheDocument();
  expect(screen.getByDisplayValue("imap.example.com")).toBeInTheDocument();
});

test("keeps settings chrome draggable without putting return action beside traffic lights", async () => {
  const { container } = renderSettingsPage();
  await screen.findByText("1 个账号");

  const returnLink = screen.getByRole("link", { name: "返回应用" });
  const windowDragRegion = container.querySelector(
    "[data-settings-window-drag-region]"
  );
  const mainTitle = screen.getByRole("heading", {
    level: 1,
    name: "常规",
  });

  expect(windowDragRegion).toHaveClass("draglayer");
  expect(returnLink.closest(".draglayer")).not.toBeInTheDocument();
  expect(returnLink.closest(".no-drag")).not.toBeInTheDocument();
  expect(mainTitle.closest(".draglayer")).toBeInTheDocument();
});

test("saves a new IMAP and SMTP account from the form", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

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

test("switches generated draft JSON back to the form without save validation", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

  await user.click(await screen.findByRole("button", { name: "JSON" }));
  await user.click(screen.getByRole("button", { name: "表单" }));

  expect(screen.getByLabelText("显示名称")).toBeInTheDocument();
  expect(screen.queryByText(INVALID_EMAIL_PATTERN)).not.toBeInTheDocument();
});

test("saves a new IMAP and SMTP account from strict JSON mode", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

  await user.click(await screen.findByRole("button", { name: "JSON" }));
  fireEvent.change(screen.getByLabelText("JSON"), {
    target: {
      value: JSON.stringify(
        {
          displayName: "JSON Work",
          emailAddress: "json@example.com",
          imap: {
            host: "imap.example.com",
            password: "imap-secret",
            port: 993,
            secure: true,
            username: "json@example.com",
          },
          smtp: {
            host: "smtp.example.com",
            password: "smtp-secret",
            port: 465,
            secure: true,
            username: "json@example.com",
          },
        },
        null,
        2
      ),
    },
  });
  await user.click(screen.getByRole("button", { name: "保存账号" }));

  await waitFor(() => {
    expect(saveMailAccount).toHaveBeenCalledWith({
      displayName: "JSON Work",
      emailAddress: "json@example.com",
      imap: {
        host: "imap.example.com",
        password: "imap-secret",
        port: 993,
        secure: true,
        username: "json@example.com",
      },
      smtp: {
        host: "smtp.example.com",
        password: "smtp-secret",
        port: 465,
        secure: true,
        username: "json@example.com",
      },
    });
  });
});

test("keeps invalid JSON visible instead of saving a fake account", async () => {
  const user = userEvent.setup();
  vi.mocked(saveMailAccount).mockClear();

  renderSettingsPage();
  await openMailAccounts(user);

  await user.click(await screen.findByRole("button", { name: "JSON" }));
  fireEvent.change(screen.getByLabelText("JSON"), {
    target: { value: "{not-json" },
  });
  await user.click(screen.getByRole("button", { name: "保存账号" }));

  expect(await screen.findByText(JSON_PARSE_ERROR_PATTERN)).toBeInTheDocument();
  expect(saveMailAccount).not.toHaveBeenCalled();
});

test("tests the current account connection without exposing saved passwords", async () => {
  const user = userEvent.setup();

  renderSettingsPage();
  await openMailAccounts(user);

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
