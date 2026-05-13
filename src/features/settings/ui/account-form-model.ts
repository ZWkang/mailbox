import { z } from "zod";
import {
  type MailAccount,
  type SaveMailAccountInput,
  saveMailAccountInputSchema,
} from "@/ipc/mail/schemas";
import type { AccountFormDraft, ConnectionDraft } from "./types";

const EMPTY_CONNECTION_DRAFT: ConnectionDraft = {
  host: "",
  password: "",
  port: "993",
  secure: true,
  username: "",
};

export const EMPTY_DRAFT: AccountFormDraft = {
  displayName: "",
  emailAddress: "",
  imap: { ...EMPTY_CONNECTION_DRAFT },
  smtp: {
    ...EMPTY_CONNECTION_DRAFT,
    port: "465",
  },
};

const jsonDraftConnectionSchema = z.object({
  host: z.string(),
  password: z.string().optional(),
  port: z.union([z.number().int(), z.string()]),
  secure: z.boolean(),
  username: z.string(),
});

const jsonDraftSchema = z.object({
  displayName: z.string(),
  emailAddress: z.string(),
  id: z.string().optional(),
  imap: jsonDraftConnectionSchema,
  smtp: jsonDraftConnectionSchema,
});

export function cloneEmptyDraft(): AccountFormDraft {
  return {
    ...EMPTY_DRAFT,
    imap: { ...EMPTY_DRAFT.imap },
    smtp: { ...EMPTY_DRAFT.smtp },
  };
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function toDraft(account: MailAccount): AccountFormDraft {
  const smtp = account.smtp ?? EMPTY_DRAFT.smtp;

  return {
    displayName: account.displayName,
    emailAddress: account.emailAddress,
    id: account.id,
    imap: {
      host: account.imap.host,
      password: "",
      port: String(account.imap.port),
      secure: account.imap.secure,
      username: account.imap.username,
    },
    smtp: {
      host: smtp.host,
      password: "",
      port: String(smtp.port),
      secure: smtp.secure,
      username: smtp.username,
    },
  };
}

export function toSaveInput(draft: AccountFormDraft): SaveMailAccountInput {
  return {
    displayName: draft.displayName.trim(),
    emailAddress: draft.emailAddress.trim(),
    id: draft.id,
    imap: {
      host: draft.imap.host.trim(),
      password: draft.imap.password.trim() || undefined,
      port: Number.parseInt(draft.imap.port, 10),
      secure: draft.imap.secure,
      username: draft.imap.username.trim(),
    },
    smtp: {
      host: draft.smtp.host.trim(),
      password: draft.smtp.password.trim() || undefined,
      port: Number.parseInt(draft.smtp.port, 10),
      secure: draft.smtp.secure,
      username: draft.smtp.username.trim(),
    },
  };
}

export function toJsonText(draft: AccountFormDraft): string {
  return JSON.stringify(toSaveInput(draft), null, 2);
}

export function parseJsonInput(value: string): SaveMailAccountInput {
  return saveMailAccountInputSchema.parse(JSON.parse(value));
}

export function toValidatedSaveInput(
  draft: AccountFormDraft
): SaveMailAccountInput {
  return saveMailAccountInputSchema.parse(toSaveInput(draft));
}

export function parseJsonDraft(value: string): AccountFormDraft {
  const parsed = jsonDraftSchema.parse(JSON.parse(value));

  return {
    displayName: parsed.displayName,
    emailAddress: parsed.emailAddress,
    id: parsed.id,
    imap: {
      host: parsed.imap.host,
      password: parsed.imap.password ?? "",
      port: String(parsed.imap.port),
      secure: parsed.imap.secure,
      username: parsed.imap.username,
    },
    smtp: {
      host: parsed.smtp.host,
      password: parsed.smtp.password ?? "",
      port: String(parsed.smtp.port),
      secure: parsed.smtp.secure,
      username: parsed.smtp.username,
    },
  };
}
