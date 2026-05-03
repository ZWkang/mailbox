import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  getMailAccountsPath,
  MailAccountStore,
  type SecretCodec,
} from "@/main/host/mail-account-store";

class TestSecretCodec implements SecretCodec {
  decrypt(value: string): string {
    return Buffer.from(value.slice("secret:".length), "base64").toString(
      "utf8"
    );
  }

  encrypt(value: string): string {
    return `secret:${Buffer.from(value, "utf8").toString("base64")}`;
  }
}

async function createStore(name: string) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), name));
  const filePath = getMailAccountsPath(directory);

  return {
    filePath,
    store: new MailAccountStore(filePath, new TestSecretCodec()),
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

test("encrypts secrets and never returns passwords from public account output", async () => {
  const { filePath, store } = await createStore("mail-account-secret-");

  const saved = await store.save(accountInput);
  const raw = await fs.readFile(filePath, "utf8");

  expect(saved).toMatchObject({
    displayName: "Work",
    emailAddress: "work@example.com",
    hasImapPassword: true,
    hasSmtpPassword: true,
  });
  expect(JSON.stringify(saved)).not.toContain("imap-secret");
  expect(JSON.stringify(saved)).not.toContain("smtp-secret");
  expect(raw).toContain("secret:");
  expect(raw).not.toContain("imap-secret");
  expect(raw).not.toContain("smtp-secret");

  const resolved = await store.getAccountWithSecrets(saved.id);
  expect(resolved.imap.password).toBe("imap-secret");
  expect(resolved.smtp.password).toBe("smtp-secret");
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
  expect(resolved.smtp.password).toBe("smtp-secret");
});
