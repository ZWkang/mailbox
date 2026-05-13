import type { MailAccount } from "@/ipc/mail/schemas";

export interface AccountImportDraft {
  delimiter: string;
  text: string;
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
