import type { DeepLinkTarget } from "@/ipc/deep-link/schemas";

export type MailboxMenuCommand =
  | "archive"
  | "compose"
  | "delete"
  | "mark-read"
  | "mark-unread"
  | "reply"
  | "search"
  | "settings";

export type MailboxHostEvent =
  | { command: MailboxMenuCommand; type: "menu-command" }
  | { target: DeepLinkTarget; type: "deep-link" }
  | {
      accountId?: string;
      messageId?: string;
      type: "notification-click";
    };
