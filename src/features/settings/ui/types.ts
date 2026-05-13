import type { MailAccount } from "@/ipc/mail/schemas";

export interface AccountImportDraft {
  delimiter: string;
  text: string;
}

export interface AccountFormDraft {
  displayName: string;
  emailAddress: string;
  id?: string;
  imap: ConnectionDraft;
  smtp: ConnectionDraft;
}

export interface ConnectionDraft {
  host: string;
  password: string;
  port: string;
  secure: boolean;
  username: string;
}

export type AccountState =
  | { status: "idle" }
  | { status: "loading" }
  | { data: MailAccount[]; status: "success" }
  | { error: string; status: "error" };

export type FeedbackState =
  | { status: "idle" }
  | { label: string; status: "loading" }
  | { message: string; status: "success" }
  | { error: string; status: "error" };

export type SettingsSection = "general" | "mailAccounts";
export type AccountFormMode = "form" | "json";
export type ConnectionName = "imap" | "smtp";
export type AccountTextFieldName =
  | "displayName"
  | "emailAddress"
  | "imap.host"
  | "imap.password"
  | "imap.port"
  | "imap.username"
  | "smtp.host"
  | "smtp.password"
  | "smtp.port"
  | "smtp.username";
export type AccountSecureFieldName = "imap.secure" | "smtp.secure";
