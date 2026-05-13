// @vitest-environment node

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  getMailAccountsPath,
  MailAccountStore,
} from "@/main/host/mail-account-store";
import {
  getMailDatabasePath,
  openMailDatabase,
} from "@/main/host/mail-database";
import { PlainTextMailSecretCodec } from "@/main/host/mail-secret-codec";

async function createStore(name: string) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), name));
  const databasePath = getMailDatabasePath(directory);
  const filePath = getMailAccountsPath(directory);

  return {
    filePath,
    store: new MailAccountStore({
      codec: new PlainTextMailSecretCodec(),
      connection: openMailDatabase(databasePath),
      databasePath,
      legacyAccountsPath: filePath,
    }),
  };
}

const accountInput = {
  displayName: "Work",
  emailAddress: "work@example.com",
  imap: {
    host: "imap.example.com",
    password: "imap-secret",
    port: 993,
    secure: true,
    username: "work@example.com",
  },
  smtp: {
    host: "smtp.example.com",
    password: "smtp-secret",
    port: 465,
    secure: true,
    username: "work@example.com",
  },
};

test("returns an empty account list when the file is missing", async () => {
  const { store } = await createStore("mail-account-empty-");

  await expect(store.list()).resolves.toEqual([]);
});

test("surfaces malformed account storage instead of resetting it", async () => {
  const { filePath, store } = await createStore("mail-account-invalid-");
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, "{not-json", "utf8");

  await expect(store.list()).rejects.toThrow("Failed to read mail accounts");
});

test("stores secrets in plaintext state without returning them publicly", async () => {
  const { store } = await createStore("mail-account-secret-");

  const saved = await store.save(accountInput);
  const raw = await store.readState();

  expect(saved).toMatchObject({
    displayName: "Work",
    emailAddress: "work@example.com",
    hasOAuthRefreshCredential: false,
    hasPasswordCredential: true,
    incomingAuth: "password",
    provider: "custom",
  });
  expect(JSON.stringify(saved)).not.toContain("imap-secret");
  expect(JSON.stringify(saved)).not.toContain("smtp-secret");
  expect(JSON.stringify(raw)).toContain("imap-secret");
  expect(JSON.stringify(raw)).toContain("smtp-secret");

  const resolved = await store.getAccountWithSecrets(saved.id);
  expect(resolved.imap.password).toBe("imap-secret");
  expect(resolved.smtp?.password).toBe("smtp-secret");
});

test("preserves existing passwords when editing without password input", async () => {
  const { store } = await createStore("mail-account-edit-");

  const saved = await store.save(accountInput);
  await store.save({
    ...accountInput,
    displayName: "Work renamed",
    id: saved.id,
    imap: {
      ...accountInput.imap,
      password: undefined,
    },
    smtp: {
      ...accountInput.smtp,
      password: undefined,
    },
  });

  const resolved = await store.getAccountWithSecrets(saved.id);
  expect(resolved.displayName).toBe("Work renamed");
  expect(resolved.imap.password).toBe("imap-secret");
  expect(resolved.smtp?.password).toBe("smtp-secret");
});

test("imports Hotmail OAuth credentials without returning secrets publicly", async () => {
  const { store } = await createStore("mail-account-hotmail-");

  const saved = await store.importHotmailAccounts([
    {
      clientId: "client-id",
      displayName: "Hotmail",
      emailAddress: "hotmail@example.com",
      lineNumber: 1,
      password: "mail-password",
      refreshToken: "refresh-token",
    },
  ]);
  const raw = await store.readState();

  expect(saved[0]).toMatchObject({
    emailAddress: "hotmail@example.com",
    hasOAuthRefreshCredential: true,
    hasPasswordCredential: true,
    imap: {
      host: "outlook.office365.com",
      port: 993,
      secure: true,
      username: "hotmail@example.com",
    },
    incomingAuth: "xoauth2",
    provider: "hotmail",
    smtp: undefined,
  });
  expect(JSON.stringify(saved)).not.toContain("refresh-token");
  expect(JSON.stringify(raw)).toContain("client-id");
  expect(JSON.stringify(raw)).toContain("refresh-token");
  expect(JSON.stringify(raw)).toContain("mail-password");

  const resolved = await store.getAccountWithSecrets(saved[0].id);
  expect(resolved.imap.password).toBe("mail-password");
  expect(resolved.oauth).toEqual({
    clientId: "client-id",
    refreshToken: "refresh-token",
  });
  expect(resolved.smtp).toBeUndefined();
});

test("updates an existing Hotmail import so old stored secrets can be replaced", async () => {
  const { store } = await createStore("mail-account-hotmail-update-");

  const first = await store.importHotmailAccounts([
    {
      clientId: "old-client-id",
      displayName: "Hotmail",
      emailAddress: "hotmail@example.com",
      lineNumber: 1,
      password: "old-mail-password",
      refreshToken: "old-refresh-token",
    },
  ]);
  const second = await store.importHotmailAccounts([
    {
      clientId: "new-client-id",
      displayName: "Hotmail renamed",
      emailAddress: "hotmail@example.com",
      lineNumber: 1,
      password: "new-mail-password",
      refreshToken: "new-refresh-token",
    },
  ]);

  expect(second[0].id).toBe(first[0].id);

  const resolved = await store.getAccountWithSecrets(first[0].id);
  expect(resolved.displayName).toBe("Hotmail renamed");
  expect(resolved.imap.password).toBe("new-mail-password");
  expect(resolved.oauth).toEqual({
    clientId: "new-client-id",
    refreshToken: "new-refresh-token",
  });
});

test("plain text mail secret codec returns values unchanged", () => {
  const codec = new PlainTextMailSecretCodec();

  expect(codec.encrypt("refresh-token")).toBe("refresh-token");
  expect(codec.decrypt("refresh-token")).toBe("refresh-token");
});
