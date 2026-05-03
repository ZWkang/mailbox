import { Buffer } from "node:buffer";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  type MailAccount,
  type MailAddress,
  type MailConnectionSettings,
  type MailFolder,
  type MailMessageDetail,
  type MailMessageSummary,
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

const mailAddressListSchema = z.array(mailAddressSchema);
const stringArraySchema = z.array(z.string());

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

interface MessageRow {
  account_display_name?: string;
  account_id: string;
  attachments_json: string;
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

    const legacyState = persistedMailAccountStateSchema.parse(
      await readJsonFile(this.legacyAccountsPath)
    );
    runMailDatabaseTransaction(this.client, () => {
      for (const account of legacyState.accounts) {
        this.insertPersistedAccount(account);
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
        "SELECT id, display_name, email_address FROM mail_accounts WHERE id = ?"
      )
      .get(accountId) as AccountRow | undefined;

    if (!account) {
      return undefined;
    }

    return persistedMailAccountSchema.parse({
      displayName: account.display_name,
      emailAddress: account.email_address,
      id: account.id,
      imap: this.getPersistedConnection(account.id, "imap"),
      smtp: this.getPersistedConnection(account.id, "smtp"),
    });
  }

  private getPersistedConnection(
    accountId: string,
    protocol: "imap" | "smtp"
  ): PersistedConnection {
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

  private assertUniqueAccountIdentity(input: SaveMailAccountInput): void {
    const row = this.client
      .prepare(
        `SELECT a.id
         FROM mail_accounts a
         JOIN mail_account_servers s ON s.account_id = a.id
         WHERE lower(a.email_address) = lower(?)
          AND s.protocol = 'imap'
          AND s.host = ?
          AND s.username = ?
          AND (? IS NULL OR a.id != ?)
         LIMIT 1`
      )
      .get(
        input.emailAddress,
        input.imap.host,
        input.imap.username,
        input.id ?? null,
        input.id ?? null
      ) as { id: string } | undefined;

    if (row) {
      throw new Error(
        `Mail account already exists for ${input.emailAddress} at ${input.imap.host}.`
      );
    }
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
          (id, schema_version, display_name, email_address, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          display_name = excluded.display_name,
          email_address = excluded.email_address,
          updated_at = excluded.updated_at`
      )
      .run(
        account.id,
        1,
        account.displayName,
        account.emailAddress,
        timestamp,
        timestamp
      );

    this.upsertPersistedConnection(account.id, "imap", account.imap);
    this.upsertPersistedConnection(account.id, "smtp", account.smtp);
  }

  private upsertPersistedConnection(
    accountId: string,
    protocol: "imap" | "smtp",
    connection: PersistedConnection
  ): void {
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
        `INSERT INTO mail_message_bodies (message_id, body_text)
         VALUES (?, ?)
         ON CONFLICT(message_id) DO UPDATE SET body_text = excluded.body_text`
      )
      .run(message.id, bodyText);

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
