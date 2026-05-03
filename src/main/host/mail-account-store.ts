import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  type MailAccount,
  type MailConnectionSettings,
  mailAccountSchema,
  type SaveMailAccountInput,
} from "@/ipc/mail/schemas";

export interface SecretCodec {
  decrypt(value: string): string;
  encrypt(value: string): string;
}

const persistedConnectionSchema = z.object({
  encryptedPassword: z.string(),
  host: z.string().min(1),
  port: z.number().int().min(1),
  secure: z.boolean(),
  username: z.string().min(1),
});

const persistedMailAccountSchema = z.object({
  displayName: z.string(),
  emailAddress: z.email(),
  id: z.string(),
  imap: persistedConnectionSchema,
  smtp: persistedConnectionSchema,
});

const persistedMailAccountStateSchema = z.object({
  accounts: z.array(persistedMailAccountSchema),
});

type PersistedConnection = z.infer<typeof persistedConnectionSchema>;
type PersistedMailAccount = z.infer<typeof persistedMailAccountSchema>;

export type PersistedMailAccountState = z.infer<
  typeof persistedMailAccountStateSchema
>;

export interface MailAccountWithSecrets {
  displayName: string;
  emailAddress: string;
  id: string;
  imap: MailConnectionSettings & { password: string };
  smtp: MailConnectionSettings & { password: string };
}

export const DEFAULT_MAIL_ACCOUNT_STATE: PersistedMailAccountState =
  Object.freeze({
    accounts: [],
  });

export function getMailAccountsPath(userDataPath: string): string {
  return path.join(userDataPath, "mail-accounts.json");
}

function cloneDefaultState(): PersistedMailAccountState {
  return persistedMailAccountStateSchema.parse(DEFAULT_MAIL_ACCOUNT_STATE);
}

async function readJsonFile(filePath: string): Promise<unknown> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return cloneDefaultState();
    }

    throw new Error(`Failed to read mail accounts at ${filePath}.`, {
      cause: error,
    });
  }
}

function toPublicConnection(
  connection: PersistedConnection
): MailConnectionSettings {
  return {
    host: connection.host,
    port: connection.port,
    secure: connection.secure,
    username: connection.username,
  };
}

function toPublicAccount(account: PersistedMailAccount): MailAccount {
  return mailAccountSchema.parse({
    displayName: account.displayName,
    emailAddress: account.emailAddress,
    hasImapPassword: !!account.imap.encryptedPassword,
    hasSmtpPassword: !!account.smtp.encryptedPassword,
    id: account.id,
    imap: toPublicConnection(account.imap),
    smtp: toPublicConnection(account.smtp),
  });
}

function decryptConnection(
  connection: PersistedConnection,
  codec: SecretCodec
): MailConnectionSettings & { password: string } {
  return {
    ...toPublicConnection(connection),
    password: codec.decrypt(connection.encryptedPassword),
  };
}

function toAccountWithSecrets(
  account: PersistedMailAccount,
  codec: SecretCodec
): MailAccountWithSecrets {
  return {
    displayName: account.displayName,
    emailAddress: account.emailAddress,
    id: account.id,
    imap: decryptConnection(account.imap, codec),
    smtp: decryptConnection(account.smtp, codec),
  };
}

function resolveEncryptedPassword({
  existing,
  password,
  protocol,
  codec,
}: {
  codec: SecretCodec;
  existing?: PersistedConnection;
  password?: string;
  protocol: "IMAP" | "SMTP";
}): string {
  if (password) {
    return codec.encrypt(password);
  }

  if (existing?.encryptedPassword) {
    return existing.encryptedPassword;
  }

  throw new Error(`${protocol} password is required for a new mail account.`);
}

function toPersistedConnection({
  codec,
  existing,
  input,
  protocol,
}: {
  codec: SecretCodec;
  existing?: PersistedConnection;
  input: SaveMailAccountInput["imap"];
  protocol: "IMAP" | "SMTP";
}): PersistedConnection {
  return persistedConnectionSchema.parse({
    encryptedPassword: resolveEncryptedPassword({
      codec,
      existing,
      password: input.password,
      protocol,
    }),
    host: input.host,
    port: input.port,
    secure: input.secure,
    username: input.username,
  });
}

export class MailAccountStore {
  private readonly codec: SecretCodec;

  private readonly filePath: string;

  constructor(filePath: string, codec: SecretCodec) {
    this.filePath = filePath;
    this.codec = codec;
  }

  get path(): string {
    return this.filePath;
  }

  async readState(): Promise<PersistedMailAccountState> {
    const raw = await readJsonFile(this.filePath);
    return persistedMailAccountStateSchema.parse(raw);
  }

  async writeState(
    state: PersistedMailAccountState
  ): Promise<PersistedMailAccountState> {
    const parsed = persistedMailAccountStateSchema.parse(state);
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, `${JSON.stringify(parsed, null, 2)}\n`);

    return parsed;
  }

  async list(): Promise<MailAccount[]> {
    const state = await this.readState();
    return state.accounts.map(toPublicAccount);
  }

  async getAccountWithSecrets(
    accountId: string
  ): Promise<MailAccountWithSecrets> {
    const state = await this.readState();
    const account = state.accounts.find((item) => item.id === accountId);

    if (!account) {
      throw new Error(`Mail account not found: ${accountId}`);
    }

    return toAccountWithSecrets(account, this.codec);
  }

  async resolveCandidateWithSecrets(
    input: SaveMailAccountInput
  ): Promise<MailAccountWithSecrets> {
    const state = await this.readState();
    const existing = input.id
      ? state.accounts.find((account) => account.id === input.id)
      : undefined;

    const candidate = this.buildPersistedAccount(input, existing);
    return toAccountWithSecrets(candidate, this.codec);
  }

  async save(input: SaveMailAccountInput): Promise<MailAccount> {
    const state = await this.readState();
    const existingIndex = input.id
      ? state.accounts.findIndex((account) => account.id === input.id)
      : -1;
    const existing =
      existingIndex >= 0 ? state.accounts[existingIndex] : undefined;
    const nextAccount = this.buildPersistedAccount(input, existing);
    const accounts =
      existingIndex >= 0
        ? state.accounts.map((account, index) =>
            index === existingIndex ? nextAccount : account
          )
        : [...state.accounts, nextAccount];

    await this.writeState({ accounts });

    return toPublicAccount(nextAccount);
  }

  async delete(accountId: string): Promise<{ deleted: boolean }> {
    const state = await this.readState();
    const accounts = state.accounts.filter(
      (account) => account.id !== accountId
    );

    if (accounts.length === state.accounts.length) {
      return {
        deleted: false,
      };
    }

    await this.writeState({ accounts });

    return {
      deleted: true,
    };
  }

  private buildPersistedAccount(
    input: SaveMailAccountInput,
    existing?: PersistedMailAccount
  ): PersistedMailAccount {
    return persistedMailAccountSchema.parse({
      displayName: input.displayName,
      emailAddress: input.emailAddress,
      id: input.id ?? crypto.randomUUID(),
      imap: toPersistedConnection({
        codec: this.codec,
        existing: existing?.imap,
        input: input.imap,
        protocol: "IMAP",
      }),
      smtp: toPersistedConnection({
        codec: this.codec,
        existing: existing?.smtp,
        input: input.smtp,
        protocol: "SMTP",
      }),
    });
  }
}
