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
const FORM_SCHEMA_ERROR_PATTERN = /Invalid|Too small/;
const PERSISTENT_CONNECTED_PATTERN = /已连接|connected/i;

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
  expect(screen.getByText("Work").closest("button")).toHaveAttribute(
    "aria-current",
    "true"
  );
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
    screen.getByText("在一个工作台里填写身份、IMAP 收信和 SMTP 发信配置。")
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

test("keeps JSON editing behind the advanced account configuration entry", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

  expect(
    screen.queryByRole("button", { name: "JSON" })
  ).not.toBeInTheDocument();

  await user.click(
    await screen.findByRole("button", { name: "高级 JSON 配置" })
  );
  await user.click(screen.getByRole("button", { name: "返回表单" }));

  expect(screen.getByLabelText("显示名称")).toBeInTheDocument();
  expect(screen.queryByText(INVALID_EMAIL_PATTERN)).not.toBeInTheDocument();
});

test("saves a new IMAP and SMTP account from strict JSON mode", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

  await user.click(
    await screen.findByRole("button", { name: "高级 JSON 配置" })
  );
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

  await user.click(
    await screen.findByRole("button", { name: "高级 JSON 配置" })
  );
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

test("surfaces form schema errors without saving fake account data", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);
  vi.mocked(saveMailAccount).mockClear();

  renderSettingsPage();
  await openMailAccounts(user);

  await user.type(screen.getByLabelText("显示名称"), "Work");
  await user.type(screen.getByLabelText("邮箱地址"), "work@example.com");
  await user.click(screen.getByRole("button", { name: "保存账号" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    FORM_SCHEMA_ERROR_PATTERN
  );
  expect(saveMailAccount).not.toHaveBeenCalled();
});

test("does not show a fake persistent connection state in the account list", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByDisplayValue("imap.example.com");

  expect(
    screen.queryByText(PERSISTENT_CONNECTED_PATTERN)
  ).not.toBeInTheDocument();
  expect(container.querySelector(".bg-success")).not.toBeInTheDocument();
});

test("does not infer server hosts from the email address", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValue([]);

  renderSettingsPage();
  await openMailAccounts(user);

  await user.type(screen.getByLabelText("邮箱地址"), "work@example.com");

  const hosts = screen.getAllByLabelText("服务器");
  expect(hosts[0]).toHaveValue("");
  expect(hosts[1]).toHaveValue("");
});

test("keeps account actions in a sticky explicit action bar", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByDisplayValue("imap.example.com");

  const actionBar = container.querySelector("[data-account-action-bar]");

  expect(actionBar).toHaveClass("sticky");
  expect(
    within(actionBar as HTMLElement).getByRole("button", { name: "测试连接" })
  ).toBeInTheDocument();
  expect(
    within(actionBar as HTMLElement).getByRole("button", { name: "保存账号" })
  ).toBeInTheDocument();
  expect(
    within(actionBar as HTMLElement).getByRole("button", { name: "删除账号" })
  ).toBeInTheDocument();
});

test("sizes the account workspace from the available settings pane", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByDisplayValue("imap.example.com");

  const main = screen.getByRole("main", { name: "邮箱账号" });
  const workspace = container.querySelector("[data-account-workspace]");

  expect(main).toHaveClass("overflow-hidden");
  expect(main).not.toHaveClass("overflow-y-auto");
  expect(workspace).toHaveClass("min-h-0", "flex-1", "overflow-hidden");
  expect(workspace).not.toHaveClass("h-[calc(100vh-12rem)]");
});

test("deletes the selected account from the sticky action bar", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByDisplayValue("imap.example.com");

  const actionBar = container.querySelector("[data-account-action-bar]");
  await user.click(
    within(actionBar as HTMLElement).getByRole("button", { name: "删除账号" })
  );

  await waitFor(() => {
    expect(deleteMailAccount).toHaveBeenCalledWith({ accountId: "account-1" });
  });
  expect(await screen.findByRole("status")).toHaveTextContent("账号已删除。");
});
