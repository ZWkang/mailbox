import type {
  MailMessageSummary,
  SendMailMessageOutput,
} from "@/ipc/mail/schemas";

export const SYNC_LIMIT = 50;

export interface ComposeDraftState {
  body: string;
  subject: string;
  to: string;
}

export type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { data: T; status: "success" }
  | { error: string; status: "error" };

export type ReaderMode =
  | { messageId?: string; type: "message" }
  | { type: "compose" };

export interface MessagePendingAction {
  messageId: string;
  type: "delete" | "moveToInbox" | "moveToTrash";
}

export type SendState =
  | { status: "idle" }
  | { status: "sending" }
  | { result: SendMailMessageOutput; status: "sent" }
  | { error: string; status: "error" };

export const EMPTY_DRAFT: ComposeDraftState = {
  body: "",
  subject: "",
  to: "",
};

export type AddressList = MailMessageSummary["from"];
