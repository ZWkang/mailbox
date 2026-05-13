// @vitest-environment node

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  getMailDatabasePath,
  openMailDatabase,
} from "@/main/host/mail-database";

test("clears folder sync states after adding cached html bodies", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "mail-db-html-"));
  const databasePath = getMailDatabasePath(directory);
  const accountId = "account-1";
  const folderId = "folder-trash";
  const now = "2026-05-13T00:00:00.000Z";
  const initialConnection = openMailDatabase(databasePath);

  try {
    initialConnection.client
      .prepare(
        `INSERT INTO mail_accounts
          (id, schema_version, display_name, email_address, created_at,
           updated_at, provider, incoming_auth)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        accountId,
        1,
        "Work",
        "work@example.com",
        now,
        now,
        "hotmail",
        "xoauth2"
      );
    initialConnection.client
      .prepare(
        `INSERT INTO mail_folders
          (id, account_id, path, name, special_use, total_count, unread_count,
           uid_validity, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        folderId,
        accountId,
        "Deleted",
        "Deleted",
        "\\Trash",
        1,
        0,
        "42",
        now
      );
    initialConnection.client
      .prepare(
        `INSERT INTO mail_sync_states
          (account_id, folder_id, last_synced_at, highest_uid, uid_validity)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(accountId, folderId, now, 7, "42");
    initialConnection.client
      .prepare("DELETE FROM mail_schema_migrations WHERE id = ?")
      .run(4);
  } finally {
    initialConnection.client.close();
  }

  const migratedConnection = openMailDatabase(databasePath);

  try {
    const syncStateRow = migratedConnection.client
      .prepare("SELECT COUNT(*) AS count FROM mail_sync_states")
      .get() as { count: number };
    const migrationRow = migratedConnection.client
      .prepare(
        "SELECT COUNT(*) AS count FROM mail_schema_migrations WHERE id = ?"
      )
      .get(4) as { count: number };

    expect(syncStateRow.count).toBe(0);
    expect(migrationRow.count).toBe(1);
  } finally {
    migratedConnection.client.close();
  }
});
