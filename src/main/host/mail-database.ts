import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface MailDatabaseConnection {
  client: DatabaseSync;
}

const MAIL_DATABASE_MIGRATIONS: Array<{ id: number; sql: string }> = [
  {
    id: 1,
    sql: `
CREATE TABLE IF NOT EXISTS mail_store_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mail_accounts (
  id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL DEFAULT 1,
  display_name TEXT NOT NULL,
  email_address TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_accounts_email_idx ON mail_accounts(email_address);

CREATE TABLE IF NOT EXISTS mail_account_servers (
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  protocol TEXT NOT NULL CHECK (protocol IN ('imap', 'smtp')),
  host TEXT NOT NULL,
  port INTEGER NOT NULL,
  secure INTEGER NOT NULL CHECK (secure IN (0, 1)),
  username TEXT NOT NULL,
  CONSTRAINT mail_account_servers_pk PRIMARY KEY (account_id, protocol)
);
CREATE INDEX IF NOT EXISTS mail_account_servers_identity_idx
  ON mail_account_servers(protocol, host, username);

CREATE TABLE IF NOT EXISTS mail_account_secrets (
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  protocol TEXT NOT NULL CHECK (protocol IN ('imap', 'smtp')),
  encrypted_password TEXT NOT NULL,
  CONSTRAINT mail_account_secrets_pk PRIMARY KEY (account_id, protocol)
);

CREATE TABLE IF NOT EXISTS mail_folders (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  name TEXT NOT NULL,
  special_use TEXT,
  total_count INTEGER NOT NULL DEFAULT 0,
  unread_count INTEGER NOT NULL DEFAULT 0,
  uid_validity TEXT,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS mail_folders_account_path_idx
  ON mail_folders(account_id, path);

CREATE TABLE IF NOT EXISTS mail_messages (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES mail_folders(id) ON DELETE CASCADE,
  folder_path TEXT NOT NULL,
  uid INTEGER NOT NULL,
  uid_validity TEXT NOT NULL,
  subject TEXT NOT NULL,
  preview TEXT NOT NULL,
  date TEXT,
  from_json TEXT NOT NULL,
  to_json TEXT NOT NULL,
  attachments_json TEXT NOT NULL,
  flags_json TEXT NOT NULL,
  has_attachments INTEGER NOT NULL CHECK (has_attachments IN (0, 1)),
  starred INTEGER NOT NULL CHECK (starred IN (0, 1)),
  unread INTEGER NOT NULL CHECK (unread IN (0, 1)),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_messages_account_folder_idx
  ON mail_messages(account_id, folder_id);
CREATE UNIQUE INDEX IF NOT EXISTS mail_messages_uid_idx
  ON mail_messages(account_id, folder_id, uid_validity, uid);

CREATE TABLE IF NOT EXISTS mail_message_bodies (
  message_id TEXT PRIMARY KEY REFERENCES mail_messages(id) ON DELETE CASCADE,
  body_text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mail_sync_states (
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES mail_folders(id) ON DELETE CASCADE,
  last_synced_at TEXT NOT NULL,
  highest_uid INTEGER,
  uid_validity TEXT NOT NULL,
  CONSTRAINT mail_sync_states_pk PRIMARY KEY (account_id, folder_id)
);

CREATE TABLE IF NOT EXISTS mail_search_documents (
  message_id TEXT PRIMARY KEY REFERENCES mail_messages(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  folder_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  from_text TEXT NOT NULL,
  to_text TEXT NOT NULL,
  preview TEXT NOT NULL,
  body_text TEXT NOT NULL,
  search_text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_search_documents_account_idx
  ON mail_search_documents(account_id);
CREATE INDEX IF NOT EXISTS mail_search_documents_folder_idx
  ON mail_search_documents(folder_id);

CREATE VIRTUAL TABLE IF NOT EXISTS mail_search_fts USING fts5(
  message_id UNINDEXED,
  account_id UNINDEXED,
  folder_id UNINDEXED,
  subject,
  from_text,
  to_text,
  preview,
  body_text,
  search_text,
  tokenize = 'unicode61'
);
`,
  },
  {
    id: 2,
    sql: `
ALTER TABLE mail_accounts ADD COLUMN provider TEXT NOT NULL DEFAULT 'custom';
ALTER TABLE mail_accounts ADD COLUMN incoming_auth TEXT NOT NULL DEFAULT 'password';

CREATE TABLE IF NOT EXISTS mail_account_oauth_credentials (
  account_id TEXT PRIMARY KEY REFERENCES mail_accounts(id) ON DELETE CASCADE,
  encrypted_client_id TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL
);
`,
  },
  {
    id: 3,
    sql: `
ALTER TABLE mail_message_bodies ADD COLUMN body_html TEXT;
`,
  },
  {
    id: 4,
    sql: `
DELETE FROM mail_sync_states;
`,
  },
];

export function getMailDatabasePath(userDataPath: string): string {
  return path.join(userDataPath, "mailbox.sqlite");
}

export function openMailDatabase(filePath: string): MailDatabaseConnection {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const client = new DatabaseSync(filePath);
  client.exec("PRAGMA foreign_keys = ON");
  client.exec("PRAGMA journal_mode = WAL");
  applyMailDatabaseMigrations(client);

  return {
    client,
  };
}

export function runMailDatabaseTransaction<T>(
  client: DatabaseSync,
  callback: () => T
): T {
  client.exec("BEGIN IMMEDIATE");
  try {
    const result = callback();
    client.exec("COMMIT");
    return result;
  } catch (error) {
    client.exec("ROLLBACK");
    throw error;
  }
}

function applyMailDatabaseMigrations(client: DatabaseSync): void {
  client.exec(`
CREATE TABLE IF NOT EXISTS mail_schema_migrations (
  id INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);
`);

  const applied = new Set(
    client
      .prepare("SELECT id FROM mail_schema_migrations")
      .all()
      .map((row) => (row as { id: number }).id)
  );

  for (const migration of MAIL_DATABASE_MIGRATIONS) {
    if (applied.has(migration.id)) {
      continue;
    }

    runMailDatabaseTransaction(client, () => {
      client.exec(migration.sql);
      client
        .prepare(
          "INSERT INTO mail_schema_migrations (id, applied_at) VALUES (?, ?)"
        )
        .run(migration.id, new Date().toISOString());
    });
  }
}
