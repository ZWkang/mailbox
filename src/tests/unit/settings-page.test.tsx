import { RouterContextProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { vi } from "vitest";
import {
  deleteMailAccount,
  importHotmailAccounts,
  listMailAccounts,
} from "@/actions/mail";
import { SettingsPage } from "@/features/settings/ui/settings-page";
import "@/localization/i18n";
import { router } from "@/utils/routes";

vi.mock("@/actions/mail", () => ({
  deleteMailAccount: vi.fn(),
  importHotmailAccounts: vi.fn(),
  listMailAccounts: vi.fn(),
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

beforeEach(async () => {
  localStorage.clear();
  vi.mocked(listMailAccounts).mockResolvedValue([account]);
  vi.mocked(importHotmailAccounts).mockResolvedValue([account]);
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

test("renders the mail account settings shell with receiving protocol copy", async () => {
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
  expect(screen.getByText("IMAP 收信")).toBeInTheDocument();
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

test("imports Hotmail accounts from configurable delimited text", async () => {
  const user = userEvent.setup();
  vi.mocked(listMailAccounts).mockResolvedValueOnce([]);

  renderSettingsPage();
  await openMailAccounts(user);

  expect(screen.getByText("Hotmail 文本导入")).toBeInTheDocument();
  expect(screen.queryByLabelText("显示名称")).not.toBeInTheDocument();

  await user.clear(screen.getByLabelText("分隔符"));
  await user.type(screen.getByLabelText("分隔符"), "----");
  await user.type(
    screen.getByLabelText("账号文本"),
    "work@hotmail.com----mail-password----client-id----refresh-token"
  );
  await user.click(screen.getByRole("button", { name: "导入账号" }));

  await waitFor(() => {
    expect(importHotmailAccounts).toHaveBeenCalledWith({
      delimiter: "----",
      text: "work@hotmail.com----mail-password----client-id----refresh-token",
    });
  });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "已导入 1 个账号。"
  );
});

test("keeps sanitized import errors visible instead of saving fake account data", async () => {
  const user = userEvent.setup();
  vi.mocked(importHotmailAccounts).mockRejectedValue(
    new Error("Line 2: OAuth token exchange failed: invalid_grant")
  );

  renderSettingsPage();
  await openMailAccounts(user);

  await user.type(
    screen.getByLabelText("账号文本"),
    "bad@hotmail.com----password----client-id----refresh-token"
  );
  await user.click(screen.getByRole("button", { name: "导入账号" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Line 2: OAuth token exchange failed: invalid_grant"
  );
});

test("keeps account actions in a sticky explicit action bar", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByText("work@example.com");

  const actionBar = container.querySelector("[data-account-action-bar]");

  expect(actionBar).toHaveClass("sticky");
  expect(
    within(actionBar as HTMLElement).getByRole("button", { name: "导入账号" })
  ).toBeInTheDocument();
  expect(
    within(actionBar as HTMLElement).getByRole("button", { name: "删除账号" })
  ).toBeInTheDocument();
});

test("sizes the account workspace from the available settings pane", async () => {
  const user = userEvent.setup();
  const { container } = renderSettingsPage();

  await openMailAccounts(user);
  await screen.findByText("work@example.com");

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
  await screen.findByText("work@example.com");

  const actionBar = container.querySelector("[data-account-action-bar]");
  await user.click(
    within(actionBar as HTMLElement).getByRole("button", { name: "删除账号" })
  );

  await waitFor(() => {
    expect(deleteMailAccount).toHaveBeenCalledWith({ accountId: "account-1" });
  });
  expect(await screen.findByRole("status")).toHaveTextContent("账号已删除。");
});
