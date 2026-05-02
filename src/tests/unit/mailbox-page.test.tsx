import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { MailboxPage } from "@/features/mailbox/ui/mailbox-page";
import "@/localization/i18n";

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage("zh-CN");
});

test("renders the mailbox workspace with unified views and accounts", () => {
  render(<MailboxPage />);

  expect(
    screen.getByRole("heading", { level: 1, name: "邮箱" })
  ).toBeInTheDocument();
  expect(screen.getByText("统一入口")).toBeInTheDocument();
  expect(screen.getByText("邮箱账号")).toBeInTheDocument();
  expect(screen.getAllByText("zhou@example.com").length).toBeGreaterThan(0);
  expect(screen.getAllByText("team@mailbox.dev").length).toBeGreaterThan(0);
  expect(screen.getAllByText("收件箱").length).toBeGreaterThan(1);
  expect(screen.getAllByText("基础布局评审笔记").length).toBeGreaterThan(1);
});

test("opens a selected message in the reader", async () => {
  const user = userEvent.setup();
  render(<MailboxPage />);

  await user.click(screen.getByText("周末安排确认"));

  expect(
    screen.getByText(
      "周末行程已经确认。我把需要回复的事项先标星，方便晚些时候统一处理。"
    )
  ).toBeInTheDocument();
});

test("switches the reader area to compose mode", async () => {
  const user = userEvent.setup();
  render(<MailboxPage />);

  await user.click(screen.getByRole("button", { name: "撰写" }));

  expect(screen.getByText("本地草稿")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "发送未启用" })).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "正文" })).toBeInTheDocument();
});

test("switches mailbox copy to English from the language toggle", async () => {
  const user = userEvent.setup();
  render(<MailboxPage />);

  await user.click(screen.getByRole("radio", { name: "EN" }));

  expect(
    screen.getByRole("heading", { level: 1, name: "Mailbox" })
  ).toBeInTheDocument();
  expect(screen.getByText("Unified views")).toBeInTheDocument();
  expect(screen.getAllByText("Inbox").length).toBeGreaterThan(1);
});
