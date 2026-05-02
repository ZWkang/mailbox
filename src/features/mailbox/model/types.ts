export type MailboxFolderKind =
  | "inbox"
  | "sent"
  | "drafts"
  | "archive"
  | "trash";

export type MailboxSmartViewKind = "unified-inbox" | "unread" | "starred";

export type MailboxAccountStatus = "synced" | "syncing" | "attention";

export interface MailboxFolder {
  id: string;
  kind: MailboxFolderKind;
  labelKey: string;
  unreadCount: number;
}

export interface MailboxAccount {
  address: string;
  folders: MailboxFolder[];
  id: string;
  name: string;
  status: MailboxAccountStatus;
  unreadCount: number;
}

export interface MailboxSmartView {
  id: MailboxSmartViewKind;
  labelKey: string;
  unreadCount: number;
}

export type MailboxView =
  | { type: "smart"; id: MailboxSmartViewKind }
  | { type: "folder"; accountId: string; folderId: string };

export interface MailAttachment {
  id: string;
  name: string;
  sizeLabel: string;
}

export interface MailMessage {
  accountId: string;
  attachments: MailAttachment[];
  bodyKeys: string[];
  folderId: string;
  fromAddress: string;
  fromName: string;
  hasAttachments: boolean;
  id: string;
  previewKey: string;
  sentAtLabel: string;
  starred: boolean;
  subjectKey: string;
  toAddress: string;
  toName: string;
  unread: boolean;
}

export type ReaderMode =
  | { type: "message"; messageId: string }
  | { type: "compose" };

export interface ComposeDraftState {
  body: string;
  subject: string;
  to: string;
}
