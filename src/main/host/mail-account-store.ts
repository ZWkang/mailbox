import { Buffer } from "node:buffer";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  type DeleteMailMessageOutput,
  type MailAccount,
  type MailAddress,
  type MailConnectionSettings,
  type MailFolder,
  type MailIncomingAuth,
  type MailMessageDetail,
  type MailMessageSummary,
  type MailProvider,
  type MoveMailMessageToTrashOutput,
  mailAccountSchema,
  mailAddressSchema,
  mailAttachmentSchema,
  mailMessageDetailSchema,
  type SaveMailAccountInput,
} from "@/ipc/mail/schemas";
import {
  type MailDatabaseConnection,
  runMailDatabaseTransaction,
} from "./mail-database";
import {
  buildMailSearchQuery,
  buildMailSearchText,
} from "./mail-search-tokenizer";

export interface SecretCodec {
  decrypt(value: string): string;
  encrypt(value: string): string;
}

const LEGACY_MIGRATION_META_KEY = "legacyMailAccountsMigrated";

const persistedConnectionSchema = z.object({
  encryptedPassword: z.string().optional(),
  host: z.string().min(1),
  port: z.number().int().min(1),
  secure: z.boolean(),
  username: z.string().min(1),
});

const persistedOAuthCredentialsSchema = z.object({
  encryptedClientId: z.string(),
  encryptedRefreshToken: z.string(),
});

const persistedMailAccountSchema = z.object({
  displayName: z.string(),
  emailAddress: z.email(),
  id: z.string(),
  incomingAuth: z.enum(["password", "xoauth2"]),
  imap: persistedConnectionSchema,
  oauth: persistedOAuthCredentialsSchema.optional(),
  provider: z.enum(["custom", "hotmail"]),
  smtp: persistedConnectionSchema.optional(),
});

const legacyPersistedConnectionSchema = persistedConnectionSchema.extend({
  encryptedPassword: z.string(),
});

const legacyPersistedMailAccountSchema = z.object({
  displayName: z.string(),
  emailAddress: z.email(),
  id: z.string(),
  imap: legacyPersistedConnectionSchema,
  smtp: legacyPersistedConnectionSchema,
});

const legacyPersistedMailAccountStateSchema = z.object({
  accounts: z.array(legacyPersistedMailAccountSchema),
});

const persistedMailAccountStateSchema = z.object({
  accounts: z.array(persistedMailAccountSchema),
});

const mailAddressListSchema = z.array(mailAddressSchema);
const stringArraySchema = z.array(z.string());

type PersistedConnection = z.infer<typeof persistedConnectionSchema>;
type PersistedMailAccount = z.infer<typeof persistedMailAccountSchema>;
type PersistedOAuthCredentials = z.infer<
  typeof persistedOAuthCredentialsSchema
>;
type LegacyPersistedMailAccount = z.infer<
  typeof legacyPersistedMailAccountSchema
>;

export type PersistedMailAccountState = z.infer<
  typeof persistedMailAccountStateSchema
>;

export interface MailAccountWithSecrets {
  displayName: string;
  emailAddress: string;
  id: string;
  imap: MailConnectionSettings & { password?: string };
  incomingAuth: MailIncomingAuth;
  oauth?: {
    clientId: string;
    refreshToken: string;
  };
  provider: MailProvider;
  smtp?: MailConnectionSettings & { password?: string };
}

export interface HotmailImportCandidate {
  clientId: string;
  displayName: string;
  emailAddress: string;
  lineNumber: number;
  password: string;
  refreshToken: string;
}

interface MailAccountStoreOptions {
  codec: SecretCodec;
  connection: MailDatabaseConnection;
  databasePath: string;
  legacyAccountsPath: string;
}

interface AccountRow {
  display_name: string;
  email_address: string;
  id: string;
  incoming_auth: MailIncomingAuth;
  provider: MailProvider;
}

interface ServerRow {
  host: string;
  port: number;
  secure: number;
  username: string;
}

interface SecretRow {
  encrypted_password: string;
}

interface OAuthCredentialsRow {
  encrypted_client_id: string;
  encrypted_refresh_token: string;
}

interface FolderRow {
  account_id: string;
  id: string;
  name: string;
  path: string;
  special_use: string | null;
  total_count: number;
  uid_validity: string | null;
  unread_count: number;
}

interface FolderSyncStateRow {
  path: string;
}

interface MessageRow {
  account_display_name?: string;
  account_id: string;
  attachments_json: string;
  body_html: string | null;
  body_text: string;
  date: string | null;
  flags_json: string;
  folder_name?: string;
  folder_path: string;
  from_json: string;
  has_attachments: number;
  id: string;
  preview: string;
  starred: number;
  subject: string;
  to_json: string;
  uid: number;
  uid_validity: string;
  unread: number;
}

interface MessageCacheLocationRow {
  account_id: string;
  folder_id: string;
  folder_path: string;
  unread: number;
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

function nowIso(): string {
  return new Date().toISOString();
}

function makeFolderId(accountId: string, folderPath: string): string {
  return `folder:${accountId}:${Buffer.from(folderPath).toString("base64url")}`;
}

function toHotmailImapInput(
  candidate: Pick<HotmailImportCandidate, "emailAddress" | "password">
): SaveMailAccountInput["imap"] {
  return {
    host: "outlook.office365.com",
    password: candidate.password,
    port: 993,
    secure: true,
    username: candidate.emailAddress,
  };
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
    hasOAuthRefreshCredential: !!account.oauth?.encryptedRefreshToken,
    hasPasswordCredential: !!account.imap.encryptedPassword,
    id: account.id,
    incomingAuth: account.incomingAuth,
    imap: toPublicConnection(account.imap),
    provider: account.provider,
    smtp: account.smtp ? toPublicConnection(account.smtp) : undefined,
  });
}

function decryptConnection(
  connection: PersistedConnection,
  codec: SecretCodec
): MailConnectionSettings & { password?: string } {
  return {
    ...toPublicConnection(connection),
    password: connection.encryptedPassword
      ? codec.decrypt(connection.encryptedPassword)
      : undefined,
  };
}

function decryptOAuthCredentials(
  credentials: PersistedOAuthCredentials | undefined,
  codec: SecretCodec
): MailAccountWithSecrets["oauth"] {
  if (!credentials) {
    return undefined;
  }

  return {
    clientId: codec.decrypt(credentials.encryptedClientId),
    refreshToken: codec.decrypt(credentials.encryptedRefreshToken),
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
    incomingAuth: account.incomingAuth,
    imap: decryptConnection(account.imap, codec),
    oauth: decryptOAuthCredentials(account.oauth, codec),
    provider: account.provider,
    smtp: account.smtp ? decryptConnection(account.smtp, codec) : undefined,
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
  const encryptedPassword = resolveEncryptedPassword({
    codec,
    existing,
    password: input.password,
    protocol,
  });

  return persistedConnectionSchema.parse({
    encryptedPassword,
    host: input.host,
    port: input.port,
    secure: input.secure,
    username: input.username,
  });
}

function formatAddressList(addresses: MailAddress[]): string {
  return addresses
    .map((item) => item.name || item.address)
    .filter(Boolean)
    .join(", ");
}

function parseJson<T>(schema: z.ZodType<T>, value: string): T {
  return schema.parse(JSON.parse(value));
}

function toMessageDetail(row: MessageRow): MailMessageDetail {
  return mailMessageDetailSchema.parse({
    accountDisplayName: row.account_display_name,
    accountId: row.account_id,
    attachments: parseJson(z.array(mailAttachmentSchema), row.attachments_json),
    bodyHtml: row.body_html ?? undefined,
    bodyText: row.body_text,
    date: row.date ?? undefined,
    flags: parseJson(stringArraySchema, row.flags_json),
    folderName: row.folder_name,
    folderPath: row.folder_path,
    from: parseJson(mailAddressListSchema, row.from_json),
    hasAttachments: Boolean(row.has_attachments),
    id: row.id,
    preview: row.preview,
    starred: Boolean(row.starred),
    subject: row.subject,
    to: parseJson(mailAddressListSchema, row.to_json),
    uid: row.uid,
    uidValidity: row.uid_validity,
    unread: Boolean(row.unread),
  });
}

function toMessageSummary(detail: MailMessageDetail): MailMessageSummary {
  const { bodyText: _bodyText, ...summary } = detail;
  return summary;
}

function fromLegacyPersistedAccount(
  account: LegacyPersistedMailAccount
): PersistedMailAccount {
  return persistedMailAccountSchema.parse({
    displayName: account.displayName,
    emailAddress: account.emailAddress,
    id: account.id,
    imap: account.imap,
    incomingAuth: "password",
    provider: "custom",
    smtp: account.smtp,
  });
}

export class MailAccountStore {
  private readonly client: DatabaseSync;

  private readonly codec: SecretCodec;

  private readonly databasePath: string;

  private readonly legacyAccountsPath: string;

  constructor({
    codec,
    connection,
    databasePath,
    legacyAccountsPath,
  }: MailAccountStoreOptions) {
    this.client = connection.client;
    this.codec = codec;
    this.databasePath = databasePath;
    this.legacyAccountsPath = legacyAccountsPath;
  }

  get path(): string {
    return this.databasePath;
  }

  async readState(): Promise<PersistedMailAccountState> {
    await this.migrateLegacyAccountsIfNeeded();
    return {
      accounts: this.readPersistedAccounts(),
    };
  }

  writeState(
    state: PersistedMailAccountState
  ): Promise<PersistedMailAccountState> {
    const parsed = persistedMailAccountStateSchema.parse(state);
    runMailDatabaseTransaction(this.client, () => {
      this.client.prepare("DELETE FROM mail_search_fts").run();
      this.client.prepare("DELETE FROM mail_accounts").run();
      for (const account of parsed.accounts) {
        this.insertPersistedAccount(account);
      }
      this.setMeta(LEGACY_MIGRATION_META_KEY, "true");
    });

    return Promise.resolve(parsed);
  }

  async list(): Promise<MailAccount[]> {
    await this.migrateLegacyAccountsIfNeeded();
    return this.readPersistedAccounts().map(toPublicAccount);
  }

  async getAccountWithSecrets(
    accountId: string
  ): Promise<MailAccountWithSecrets> {
    await this.migrateLegacyAccountsIfNeeded();
    const account = this.getPersistedAccountById(accountId);

    if (!account) {
      throw new Error(`Mail account not found: ${accountId}`);
    }

    return toAccountWithSecrets(account, this.codec);
  }

  async resolveCandidateWithSecrets(
    input: SaveMailAccountInput
  ): Promise<MailAccountWithSecrets> {
    await this.migrateLegacyAccountsIfNeeded();
    const existing = input.id
      ? this.getPersistedAccountById(input.id)
      : undefined;
    const candidate = this.buildPersistedAccount(input, existing);

    return toAccountWithSecrets(candidate, this.codec);
  }

  resolveHotmailCandidateWithSecrets(
    candidate: HotmailImportCandidate
  ): MailAccountWithSecrets {
    return toAccountWithSecrets(
      this.buildPersistedHotmailAccount(candidate),
      this.codec
    );
  }

  async save(input: SaveMailAccountInput): Promise<MailAccount> {
    await this.migrateLegacyAccountsIfNeeded();
    this.assertUniqueAccountIdentity(input);

    const existing = input.id
      ? this.getPersistedAccountById(input.id)
      : undefined;
    const nextAccount = this.buildPersistedAccount(input, existing);
    runMailDatabaseTransaction(this.client, () => {
      this.upsertPersistedAccount(nextAccount);
    });

    return toPublicAccount(nextAccount);
  }

  async importHotmailAccounts(
    candidates: HotmailImportCandidate[]
  ): Promise<MailAccount[]> {
    await this.migrateLegacyAccountsIfNeeded();

    if (candidates.length === 0) {
      throw new Error("At least one Hotmail account is required for import.");
    }

    const seen = new Set<string>();

    for (const candidate of candidates) {
      const identity = [
        candidate.emailAddress.toLowerCase(),
        "outlook.office365.com",
        candidate.emailAddress.toLowerCase(),
      ].join("\n");
      if (seen.has(identity)) {
        throw new Error(
          `Duplicate Hotmail import account at line ${candidate.lineNumber}: ${candidate.emailAddress}.`
        );
      }
      seen.add(identity);
    }

    const nextAccounts = candidates.map((candidate) =>
      this.buildPersistedHotmailAccount(
        candidate,
        this.findAccountIdentity({
          emailAddress: candidate.emailAddress,
          imap: toHotmailImapInput(candidate),
        })?.id
      )
    );

    runMailDatabaseTransaction(this.client, () => {
      for (const account of nextAccounts) {
        this.upsertPersistedAccount(account);
      }
    });

    return nextAccounts.map(toPublicAccount);
  }

  async delete(accountId: string): Promise<{ deleted: boolean }> {
    await this.migrateLegacyAccountsIfNeeded();
    const removed = runMailDatabaseTransaction(this.client, () => {
      this.client
        .prepare("DELETE FROM mail_search_fts WHERE account_id = ?")
        .run(accountId);
      return this.client
        .prepare("DELETE FROM mail_accounts WHERE id = ?")
        .run(accountId).changes;
    });

    return {
      deleted: removed > 0,
    };
  }

  upsertFolders(accountId: string, folders: MailFolder[]): void {
    runMailDatabaseTransaction(this.client, () => {
      for (const folder of folders) {
        this.upsertFolder(accountId, folder);
      }
    });
  }

  hydrateFolderSyncStates(
    accountId: string,
    folders: MailFolder[]
  ): MailFolder[] {
    if (folders.length === 0) {
      return folders;
    }

    const syncedRows = this.client
      .prepare(
        `SELECT f.path
         FROM mail_folders f
         JOIN mail_sync_states s ON s.account_id = f.account_id
          AND s.folder_id = f.id
         WHERE f.account_id = ?`
      )
      .all(accountId) as FolderSyncStateRow[];
    const syncedPaths = new Set(syncedRows.map((row) => row.path));

    return folders.map((folder) => ({
      ...folder,
      hasSynced: syncedPaths.has(folder.path),
    }));
  }

  cacheSyncedMessages({
    accountId,
    folderPath,
    messages,
    uidValidity,
  }: {
    accountId: string;
    folderPath: string;
    messages: MailMessageDetail[];
    uidValidity: string;
  }): void {
    runMailDatabaseTransaction(this.client, () => {
      const folder = this.ensureFolder(accountId, folderPath);

      if (folder.uid_validity && folder.uid_validity !== uidValidity) {
        this.resetFolderCache(folder.id);
      }

      this.client
        .prepare(
          "UPDATE mail_folders SET uid_validity = ?, updated_at = ? WHERE id = ?"
        )
        .run(uidValidity, nowIso(), folder.id);

      for (const message of messages) {
        this.upsertMessage(folder.id, message);
      }

      const highestUid = messages.reduce(
        (value, message) => Math.max(value, message.uid),
        0
      );

      this.client
        .prepare(
          `INSERT INTO mail_sync_states
            (account_id, folder_id, last_synced_at, highest_uid, uid_validity)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(account_id, folder_id) DO UPDATE SET
            last_synced_at = excluded.last_synced_at,
            highest_uid = excluded.highest_uid,
            uid_validity = excluded.uid_validity`
        )
        .run(accountId, folder.id, nowIso(), highestUid || null, uidValidity);
    });
  }

  getCachedMessage(messageId: string): MailMessageDetail | undefined {
    const row = this.client
      .prepare(
        `SELECT
          m.id,
          m.account_id,
          m.folder_path,
          m.uid,
          m.uid_validity,
          m.subject,
          m.preview,
          m.date,
          m.from_json,
          m.to_json,
          m.attachments_json,
          m.flags_json,
          m.has_attachments,
          m.starred,
          m.unread,
          b.body_html,
          b.body_text,
          a.display_name AS account_display_name,
          f.name AS folder_name
        FROM mail_messages m
        JOIN mail_message_bodies b ON b.message_id = m.id
        JOIN mail_accounts a ON a.id = m.account_id
        JOIN mail_folders f ON f.id = m.folder_id
        WHERE m.id = ?`
      )
      .get(messageId) as MessageRow | undefined;

    return row ? toMessageDetail(row) : undefined;
  }

  markMessageRead(messageId: string): MailMessageDetail | undefined {
    const row = this.client
      .prepare(
        `SELECT folder_id, flags_json, unread
         FROM mail_messages
         WHERE id = ?`
      )
      .get(messageId) as
      | { flags_json: string; folder_id: string; unread: number }
      | undefined;

    if (!row) {
      return undefined;
    }

    const flags = parseJson(stringArraySchema, row.flags_json);
    const nextFlags = flags.includes("\\Seen") ? flags : [...flags, "\\Seen"];

    runMailDatabaseTransaction(this.client, () => {
      this.client
        .prepare(
          `UPDATE mail_messages
           SET flags_json = ?, unread = 0, updated_at = ?
           WHERE id = ?`
        )
        .run(JSON.stringify(nextFlags), nowIso(), messageId);

      if (row.unread) {
        this.client
          .prepare(
            `UPDATE mail_folders
             SET unread_count = CASE
              WHEN unread_count > 0 THEN unread_count - 1
              ELSE 0
             END,
             updated_at = ?
             WHERE id = ?`
          )
          .run(nowIso(), row.folder_id);
      }
    });

    return this.getCachedMessage(messageId);
  }

  moveMessageToFolder(
    messageId: string,
    destinationFolderPath: string
  ): MoveMailMessageToTrashOutput | undefined {
    const row = this.getMessageCacheLocation(messageId);
    if (!row) {
      return undefined;
    }

    const destinationFolder = this.ensureFolder(
      row.account_id,
      destinationFolderPath
    );
    const wasUnread = Boolean(row.unread);

    runMailDatabaseTransaction(this.client, () => {
      this.deleteCachedMessageRow(messageId);
      this.decrementFolderCounts(row.folder_id, wasUnread);
      this.incrementFolderCounts(destinationFolder.id, wasUnread);
    });

    return {
      accountId: row.account_id,
      destinationFolderPath,
      messageId,
      sourceFolderPath: row.folder_path,
      wasUnread,
    };
  }

  deleteMessage(messageId: string): DeleteMailMessageOutput | undefined {
    const row = this.getMessageCacheLocation(messageId);
    if (!row) {
      return undefined;
    }

    const wasUnread = Boolean(row.unread);

    runMailDatabaseTransaction(this.client, () => {
      this.deleteCachedMessageRow(messageId);
      this.decrementFolderCounts(row.folder_id, wasUnread);
    });

    return {
      accountId: row.account_id,
      messageId,
      sourceFolderPath: row.folder_path,
      wasUnread,
    };
  }

  listCachedMessages({
    accountId,
    folderPath,
    limit,
  }: {
    accountId: string;
    folderPath: string;
    limit: number;
  }): MailMessageSummary[] {
    const rows = this.client
      .prepare(
        `SELECT
          m.id,
          m.account_id,
          m.folder_path,
          m.uid,
          m.uid_validity,
          m.subject,
          m.preview,
          m.date,
          m.from_json,
          m.to_json,
          m.attachments_json,
          m.flags_json,
          m.has_attachments,
          m.starred,
          m.unread,
          b.body_html,
          b.body_text,
          a.display_name AS account_display_name,
          f.name AS folder_name
        FROM mail_messages m
        JOIN mail_message_bodies b ON b.message_id = m.id
        JOIN mail_accounts a ON a.id = m.account_id
        JOIN mail_folders f ON f.id = m.folder_id
        WHERE m.account_id = ? AND m.folder_path = ?
        ORDER BY COALESCE(m.date, '') DESC, m.uid DESC
        LIMIT ?`
      )
      .all(accountId, folderPath, limit) as MessageRow[];

    return rows.map((row) => toMessageSummary(toMessageDetail(row)));
  }

  searchMessages(query: string, limit: number): MailMessageSummary[] {
    const matchQuery = buildMailSearchQuery(query);
    if (!matchQuery) {
      return [];
    }

    const rows = this.client
      .prepare(
        `SELECT
          m.id,
          m.account_id,
          m.folder_path,
          m.uid,
          m.uid_validity,
          m.subject,
          m.preview,
          m.date,
          m.from_json,
          m.to_json,
          m.attachments_json,
          m.flags_json,
          m.has_attachments,
          m.starred,
          m.unread,
          b.body_html,
          b.body_text,
          a.display_name AS account_display_name,
          folders.name AS folder_name
        FROM mail_search_fts
        JOIN mail_messages m ON m.id = mail_search_fts.message_id
        JOIN mail_message_bodies b ON b.message_id = m.id
        JOIN mail_accounts a ON a.id = m.account_id
        JOIN mail_folders folders ON folders.id = m.folder_id
        WHERE mail_search_fts MATCH ?
        ORDER BY bm25(mail_search_fts)
        LIMIT ?`
      )
      .all(matchQuery, limit) as MessageRow[];

    return rows.map((row) => toMessageSummary(toMessageDetail(row)));
  }

  private async migrateLegacyAccountsIfNeeded(): Promise<void> {
    if (this.getMeta(LEGACY_MIGRATION_META_KEY) === "true") {
      return;
    }

    if (this.getAccountCount() > 0) {
      this.setMeta(LEGACY_MIGRATION_META_KEY, "true");
      return;
    }

    const legacyState = legacyPersistedMailAccountStateSchema.parse(
      await readJsonFile(this.legacyAccountsPath)
    );
    runMailDatabaseTransaction(this.client, () => {
      for (const account of legacyState.accounts) {
        this.insertPersistedAccount(fromLegacyPersistedAccount(account));
      }
      this.setMeta(LEGACY_MIGRATION_META_KEY, "true");
    });
  }

  private getMeta(key: string): string | undefined {
    const row = this.client
      .prepare("SELECT value FROM mail_store_meta WHERE key = ?")
      .get(key) as { value: string } | undefined;

    return row?.value;
  }

  private setMeta(key: string, value: string): void {
    this.client
      .prepare(
        `INSERT INTO mail_store_meta (key, value)
         VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
      .run(key, value);
  }

  private getAccountCount(): number {
    const row = this.client
      .prepare("SELECT COUNT(*) AS count FROM mail_accounts")
      .get() as { count: number };

    return row.count;
  }

  private readPersistedAccounts(): PersistedMailAccount[] {
    const rows = this.client
      .prepare(
        "SELECT id FROM mail_accounts ORDER BY email_address, display_name"
      )
      .all() as Array<{ id: string }>;

    return rows.map((row) => {
      const account = this.getPersistedAccountById(row.id);
      if (!account) {
        throw new Error(`Mail account disappeared while reading: ${row.id}`);
      }
      return account;
    });
  }

  private getPersistedAccountById(
    accountId: string
  ): PersistedMailAccount | undefined {
    const account = this.client
      .prepare(
        `SELECT id, display_name, email_address, provider, incoming_auth
         FROM mail_accounts
         WHERE id = ?`
      )
      .get(accountId) as AccountRow | undefined;

    if (!account) {
      return undefined;
    }

    return persistedMailAccountSchema.parse({
      displayName: account.display_name,
      emailAddress: account.email_address,
      id: account.id,
      incomingAuth: account.incoming_auth,
      imap: this.getPersistedConnection(account.id, "imap"),
      oauth: this.getPersistedOAuthCredentials(account.id),
      provider: account.provider,
      smtp: this.getPersistedConnection(account.id, "smtp", {
        optional: true,
      }),
    });
  }

  private getPersistedConnection(
    accountId: string,
    protocol: "imap" | "smtp",
    options: { optional?: boolean } = {}
  ): PersistedConnection | undefined {
    const server = this.client
      .prepare(
        `SELECT host, port, secure, username
         FROM mail_account_servers
         WHERE account_id = ? AND protocol = ?`
      )
      .get(accountId, protocol) as ServerRow | undefined;
    const secret = this.client
      .prepare(
        `SELECT encrypted_password
         FROM mail_account_secrets
         WHERE account_id = ? AND protocol = ?`
      )
      .get(accountId, protocol) as SecretRow | undefined;

    if (!(server && secret)) {
      if (options.optional) {
        return undefined;
      }

      throw new Error(
        `Mail account ${accountId} is missing ${protocol.toUpperCase()} configuration.`
      );
    }

    return persistedConnectionSchema.parse({
      encryptedPassword: secret.encrypted_password,
      host: server.host,
      port: server.port,
      secure: Boolean(server.secure),
      username: server.username,
    });
  }

  private getPersistedOAuthCredentials(
    accountId: string
  ): PersistedOAuthCredentials | undefined {
    const row = this.client
      .prepare(
        `SELECT encrypted_client_id, encrypted_refresh_token
         FROM mail_account_oauth_credentials
         WHERE account_id = ?`
      )
      .get(accountId) as OAuthCredentialsRow | undefined;

    return row
      ? persistedOAuthCredentialsSchema.parse({
          encryptedClientId: row.encrypted_client_id,
          encryptedRefreshToken: row.encrypted_refresh_token,
        })
      : undefined;
  }

  private assertUniqueAccountIdentity(input: {
    emailAddress: string;
    id?: string;
    imap: Pick<SaveMailAccountInput["imap"], "host" | "username">;
  }): void {
    const row = this.findAccountIdentity(input);

    if (row && row.id !== input.id) {
      throw new Error(
        `Mail account already exists for ${input.emailAddress} at ${input.imap.host}.`
      );
    }
  }

  private findAccountIdentity(input: {
    emailAddress: string;
    imap: Pick<SaveMailAccountInput["imap"], "host" | "username">;
  }): { id: string } | undefined {
    return this.client
      .prepare(
        `SELECT a.id
         FROM mail_accounts a
         JOIN mail_account_servers s ON s.account_id = a.id
         WHERE lower(a.email_address) = lower(?)
          AND s.protocol = 'imap'
          AND s.host = ?
          AND s.username = ?
         LIMIT 1`
      )
      .get(input.emailAddress, input.imap.host, input.imap.username) as
      | { id: string }
      | undefined;
  }

  private insertPersistedAccount(account: PersistedMailAccount): void {
    const parsed = persistedMailAccountSchema.parse(account);
    this.upsertPersistedAccount(parsed);
  }

  private upsertPersistedAccount(account: PersistedMailAccount): void {
    const timestamp = nowIso();
    this.client
      .prepare(
        `INSERT INTO mail_accounts
          (id, schema_version, display_name, email_address, provider,
           incoming_auth, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          display_name = excluded.display_name,
          email_address = excluded.email_address,
          provider = excluded.provider,
          incoming_auth = excluded.incoming_auth,
          updated_at = excluded.updated_at`
      )
      .run(
        account.id,
        1,
        account.displayName,
        account.emailAddress,
        account.provider,
        account.incomingAuth,
        timestamp,
        timestamp
      );

    this.upsertPersistedConnection(account.id, "imap", account.imap);
    if (account.smtp) {
      this.upsertPersistedConnection(account.id, "smtp", account.smtp);
    } else {
      this.deletePersistedConnection(account.id, "smtp");
    }

    if (account.oauth) {
      this.upsertOAuthCredentials(account.id, account.oauth);
    } else {
      this.deleteOAuthCredentials(account.id);
    }
  }

  private upsertPersistedConnection(
    accountId: string,
    protocol: "imap" | "smtp",
    connection: PersistedConnection
  ): void {
    if (!connection.encryptedPassword) {
      throw new Error(
        `${protocol.toUpperCase()} password credential is required.`
      );
    }

    this.client
      .prepare(
        `INSERT INTO mail_account_servers
          (account_id, protocol, host, port, secure, username)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(account_id, protocol) DO UPDATE SET
          host = excluded.host,
          port = excluded.port,
          secure = excluded.secure,
          username = excluded.username`
      )
      .run(
        accountId,
        protocol,
        connection.host,
        connection.port,
        connection.secure ? 1 : 0,
        connection.username
      );
    this.client
      .prepare(
        `INSERT INTO mail_account_secrets
          (account_id, protocol, encrypted_password)
         VALUES (?, ?, ?)
         ON CONFLICT(account_id, protocol) DO UPDATE SET
          encrypted_password = excluded.encrypted_password`
      )
      .run(accountId, protocol, connection.encryptedPassword);
  }

  private deletePersistedConnection(
    accountId: string,
    protocol: "imap" | "smtp"
  ): void {
    this.client
      .prepare(
        "DELETE FROM mail_account_secrets WHERE account_id = ? AND protocol = ?"
      )
      .run(accountId, protocol);
    this.client
      .prepare(
        "DELETE FROM mail_account_servers WHERE account_id = ? AND protocol = ?"
      )
      .run(accountId, protocol);
  }

  private upsertOAuthCredentials(
    accountId: string,
    credentials: PersistedOAuthCredentials
  ): void {
    this.client
      .prepare(
        `INSERT INTO mail_account_oauth_credentials
          (account_id, encrypted_client_id, encrypted_refresh_token)
         VALUES (?, ?, ?)
         ON CONFLICT(account_id) DO UPDATE SET
          encrypted_client_id = excluded.encrypted_client_id,
          encrypted_refresh_token = excluded.encrypted_refresh_token`
      )
      .run(
        accountId,
        credentials.encryptedClientId,
        credentials.encryptedRefreshToken
      );
  }

  private deleteOAuthCredentials(accountId: string): void {
    this.client
      .prepare(
        "DELETE FROM mail_account_oauth_credentials WHERE account_id = ?"
      )
      .run(accountId);
  }

  private buildPersistedAccount(
    input: SaveMailAccountInput,
    existing?: PersistedMailAccount
  ): PersistedMailAccount {
    return persistedMailAccountSchema.parse({
      displayName: input.displayName,
      emailAddress: input.emailAddress,
      id: input.id ?? crypto.randomUUID(),
      incomingAuth: input.incomingAuth ?? existing?.incomingAuth ?? "password",
      imap: toPersistedConnection({
        codec: this.codec,
        existing: existing?.imap,
        input: input.imap,
        protocol: "IMAP",
      }),
      oauth: existing?.oauth,
      provider: input.provider ?? existing?.provider ?? "custom",
      smtp: input.smtp
        ? toPersistedConnection({
            codec: this.codec,
            existing: existing?.smtp,
            input: input.smtp,
            protocol: "SMTP",
          })
        : undefined,
    });
  }

  private buildPersistedHotmailAccount(
    candidate: HotmailImportCandidate,
    existingId?: string
  ): PersistedMailAccount {
    return persistedMailAccountSchema.parse({
      displayName: candidate.displayName,
      emailAddress: candidate.emailAddress,
      id: existingId ?? crypto.randomUUID(),
      imap: {
        ...toHotmailImapInput(candidate),
        encryptedPassword: this.codec.encrypt(candidate.password),
      },
      incomingAuth: "xoauth2",
      oauth: {
        encryptedClientId: this.codec.encrypt(candidate.clientId),
        encryptedRefreshToken: this.codec.encrypt(candidate.refreshToken),
      },
      provider: "hotmail",
    });
  }

  private upsertFolder(accountId: string, folder: MailFolder): FolderRow {
    const id = makeFolderId(accountId, folder.path);
    this.client
      .prepare(
        `INSERT INTO mail_folders
          (id, account_id, path, name, special_use, total_count, unread_count, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(account_id, path) DO UPDATE SET
          name = excluded.name,
          special_use = excluded.special_use,
          total_count = excluded.total_count,
          unread_count = excluded.unread_count,
          updated_at = excluded.updated_at`
      )
      .run(
        id,
        accountId,
        folder.path,
        folder.name,
        folder.specialUse ?? null,
        folder.totalCount,
        folder.unreadCount,
        nowIso()
      );

    return this.getFolderByPath(accountId, folder.path);
  }

  private ensureFolder(accountId: string, folderPath: string): FolderRow {
    return (
      this.getFolderByPathOrUndefined(accountId, folderPath) ??
      this.upsertFolder(accountId, {
        accountId,
        hasSynced: false,
        name: folderPath,
        path: folderPath,
        totalCount: 0,
        unreadCount: 0,
      })
    );
  }

  private getFolderByPath(accountId: string, folderPath: string): FolderRow {
    const folder = this.getFolderByPathOrUndefined(accountId, folderPath);
    if (!folder) {
      throw new Error(`Mail folder not found: ${accountId}/${folderPath}`);
    }
    return folder;
  }

  private getFolderByPathOrUndefined(
    accountId: string,
    folderPath: string
  ): FolderRow | undefined {
    return this.client
      .prepare(
        `SELECT id, account_id, path, name, special_use, total_count, unread_count, uid_validity
         FROM mail_folders
         WHERE account_id = ? AND path = ?`
      )
      .get(accountId, folderPath) as FolderRow | undefined;
  }

  private getMessageCacheLocation(
    messageId: string
  ): MessageCacheLocationRow | undefined {
    return this.client
      .prepare(
        `SELECT account_id, folder_id, folder_path, unread
         FROM mail_messages
         WHERE id = ?`
      )
      .get(messageId) as MessageCacheLocationRow | undefined;
  }

  private deleteCachedMessageRow(messageId: string): void {
    this.client
      .prepare("DELETE FROM mail_search_fts WHERE message_id = ?")
      .run(messageId);
    this.client
      .prepare("DELETE FROM mail_search_documents WHERE message_id = ?")
      .run(messageId);
    this.client
      .prepare("DELETE FROM mail_message_bodies WHERE message_id = ?")
      .run(messageId);
    this.client
      .prepare("DELETE FROM mail_messages WHERE id = ?")
      .run(messageId);
  }

  private decrementFolderCounts(folderId: string, wasUnread: boolean): void {
    this.client
      .prepare(
        `UPDATE mail_folders
         SET total_count = CASE
          WHEN total_count > 0 THEN total_count - 1
          ELSE 0
         END,
         unread_count = CASE
          WHEN ? AND unread_count > 0 THEN unread_count - 1
          ELSE unread_count
         END,
         updated_at = ?
         WHERE id = ?`
      )
      .run(wasUnread ? 1 : 0, nowIso(), folderId);
  }

  private incrementFolderCounts(folderId: string, wasUnread: boolean): void {
    this.client
      .prepare(
        `UPDATE mail_folders
         SET total_count = total_count + 1,
          unread_count = unread_count + ?,
          updated_at = ?
         WHERE id = ?`
      )
      .run(wasUnread ? 1 : 0, nowIso(), folderId);
  }

  private resetFolderCache(folderId: string): void {
    this.client
      .prepare("DELETE FROM mail_search_fts WHERE folder_id = ?")
      .run(folderId);
    this.client
      .prepare("DELETE FROM mail_messages WHERE folder_id = ?")
      .run(folderId);
  }

  private upsertMessage(folderId: string, message: MailMessageDetail): void {
    const fromText = formatAddressList(message.from);
    const toText = formatAddressList(message.to);
    const bodyText = message.bodyText;
    const bodyHtml = message.bodyHtml ?? null;
    const searchText = buildMailSearchText([
      message.subject,
      fromText,
      toText,
      message.preview,
      bodyText,
    ]);

    this.client
      .prepare(
        `INSERT INTO mail_messages
          (id, account_id, folder_id, folder_path, uid, uid_validity, subject,
           preview, date, from_json, to_json, attachments_json, flags_json,
           has_attachments, starred, unread, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          subject = excluded.subject,
          preview = excluded.preview,
          date = excluded.date,
          from_json = excluded.from_json,
          to_json = excluded.to_json,
          attachments_json = excluded.attachments_json,
          flags_json = excluded.flags_json,
          has_attachments = excluded.has_attachments,
          starred = excluded.starred,
          unread = excluded.unread,
          updated_at = excluded.updated_at`
      )
      .run(
        message.id,
        message.accountId,
        folderId,
        message.folderPath,
        message.uid,
        message.uidValidity,
        message.subject,
        message.preview,
        message.date ?? null,
        JSON.stringify(message.from),
        JSON.stringify(message.to),
        JSON.stringify(message.attachments),
        JSON.stringify(message.flags),
        message.hasAttachments ? 1 : 0,
        message.starred ? 1 : 0,
        message.unread ? 1 : 0,
        nowIso()
      );

    this.client
      .prepare(
        `INSERT INTO mail_message_bodies (message_id, body_text, body_html)
         VALUES (?, ?, ?)
         ON CONFLICT(message_id) DO UPDATE SET
          body_text = excluded.body_text,
          body_html = excluded.body_html`
      )
      .run(message.id, bodyText, bodyHtml);

    this.client
      .prepare(
        `INSERT INTO mail_search_documents
          (message_id, account_id, folder_id, subject, from_text, to_text,
           preview, body_text, search_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(message_id) DO UPDATE SET
          subject = excluded.subject,
          from_text = excluded.from_text,
          to_text = excluded.to_text,
          preview = excluded.preview,
          body_text = excluded.body_text,
          search_text = excluded.search_text`
      )
      .run(
        message.id,
        message.accountId,
        folderId,
        message.subject,
        fromText,
        toText,
        message.preview,
        bodyText,
        searchText
      );

    this.client
      .prepare("DELETE FROM mail_search_fts WHERE message_id = ?")
      .run(message.id);
    this.client
      .prepare(
        `INSERT INTO mail_search_fts
          (message_id, account_id, folder_id, subject, from_text, to_text,
           preview, body_text, search_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        message.id,
        message.accountId,
        folderId,
        message.subject,
        fromText,
        toText,
        message.preview,
        bodyText,
        searchText
      );
  }
}
