import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const mailSchemaMigrations = sqliteTable("mail_schema_migrations", {
  appliedAt: text("applied_at").notNull(),
  id: integer("id").primaryKey(),
});

export const mailStoreMeta = sqliteTable("mail_store_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const mailAccounts = sqliteTable(
  "mail_accounts",
  {
    createdAt: text("created_at").notNull(),
    displayName: text("display_name").notNull(),
    emailAddress: text("email_address").notNull(),
    id: text("id").primaryKey(),
    incomingAuth: text("incoming_auth", {
      enum: ["password", "xoauth2"],
    })
      .notNull()
      .default("password"),
    provider: text("provider", { enum: ["custom", "hotmail"] })
      .notNull()
      .default("custom"),
    schemaVersion: integer("schema_version").notNull().default(1),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("mail_accounts_email_idx").on(table.emailAddress)]
);

export const mailAccountServers = sqliteTable(
  "mail_account_servers",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    host: text("host").notNull(),
    port: integer("port").notNull(),
    protocol: text("protocol", { enum: ["imap", "smtp"] }).notNull(),
    secure: integer("secure", { mode: "boolean" }).notNull(),
    username: text("username").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.accountId, table.protocol],
      name: "mail_account_servers_pk",
    }),
    index("mail_account_servers_identity_idx").on(
      table.protocol,
      table.host,
      table.username
    ),
  ]
);

export const mailAccountSecrets = sqliteTable(
  "mail_account_secrets",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    encryptedPassword: text("encrypted_password").notNull(),
    protocol: text("protocol", { enum: ["imap", "smtp"] }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.accountId, table.protocol],
      name: "mail_account_secrets_pk",
    }),
  ]
);

export const mailAccountOauthCredentials = sqliteTable(
  "mail_account_oauth_credentials",
  {
    accountId: text("account_id")
      .primaryKey()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    encryptedClientId: text("encrypted_client_id").notNull(),
    encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  }
);

export const mailFolders = sqliteTable(
  "mail_folders",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    path: text("path").notNull(),
    specialUse: text("special_use"),
    totalCount: integer("total_count").notNull().default(0),
    uidValidity: text("uid_validity"),
    unreadCount: integer("unread_count").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("mail_folders_account_path_idx").on(
      table.accountId,
      table.path
    ),
  ]
);

export const mailMessages = sqliteTable(
  "mail_messages",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    attachmentsJson: text("attachments_json").notNull(),
    date: text("date"),
    flagsJson: text("flags_json").notNull(),
    folderId: text("folder_id")
      .notNull()
      .references(() => mailFolders.id, { onDelete: "cascade" }),
    folderPath: text("folder_path").notNull(),
    fromJson: text("from_json").notNull(),
    hasAttachments: integer("has_attachments", { mode: "boolean" }).notNull(),
    id: text("id").primaryKey(),
    preview: text("preview").notNull(),
    starred: integer("starred", { mode: "boolean" }).notNull(),
    subject: text("subject").notNull(),
    toJson: text("to_json").notNull(),
    uid: integer("uid").notNull(),
    uidValidity: text("uid_validity").notNull(),
    unread: integer("unread", { mode: "boolean" }).notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("mail_messages_account_folder_idx").on(
      table.accountId,
      table.folderId
    ),
    uniqueIndex("mail_messages_uid_idx").on(
      table.accountId,
      table.folderId,
      table.uidValidity,
      table.uid
    ),
  ]
);

export const mailMessageBodies = sqliteTable("mail_message_bodies", {
  bodyHtml: text("body_html"),
  bodyText: text("body_text").notNull(),
  messageId: text("message_id")
    .primaryKey()
    .references(() => mailMessages.id, { onDelete: "cascade" }),
});

export const mailSyncStates = sqliteTable(
  "mail_sync_states",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    folderId: text("folder_id")
      .notNull()
      .references(() => mailFolders.id, { onDelete: "cascade" }),
    highestUid: integer("highest_uid"),
    lastSyncedAt: text("last_synced_at").notNull(),
    uidValidity: text("uid_validity").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.accountId, table.folderId],
      name: "mail_sync_states_pk",
    }),
  ]
);

export const mailSearchDocuments = sqliteTable(
  "mail_search_documents",
  {
    accountId: text("account_id").notNull(),
    bodyText: text("body_text").notNull(),
    folderId: text("folder_id").notNull(),
    fromText: text("from_text").notNull(),
    messageId: text("message_id")
      .primaryKey()
      .references(() => mailMessages.id, { onDelete: "cascade" }),
    preview: text("preview").notNull(),
    searchText: text("search_text").notNull(),
    subject: text("subject").notNull(),
    toText: text("to_text").notNull(),
  },
  (table) => [
    index("mail_search_documents_account_idx").on(table.accountId),
    index("mail_search_documents_folder_idx").on(table.folderId),
  ]
);
