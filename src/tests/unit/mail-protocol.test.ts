// @vitest-environment node

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ImapFlowOptions } from "imapflow";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { vi } from "vitest";
import {
  getMailAccountsPath,
  MailAccountStore,
  type SecretCodec,
} from "@/main/host/mail-account-store";
import {
  getMailDatabasePath,
  openMailDatabase,
} from "@/main/host/mail-database";
import {
  type ImapClientFactory,
  MailProtocolService,
  type SmtpTransportFactory,
} from "@/main/host/mail-protocol";
import {
  getHostSettingsPath,
  HostSettingsStore,
} from "@/main/host/settings-store";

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

class FakeImapClient {
  appendShouldFail = false;
  connected = false;
  mailbox = {
    delimiter: "/",
    exists: 1,
    flags: new Set<string>(),
    path: "INBOX",
    uidNext: 12,
    uidValidity: 42n,
  };

  append = () => {
    if (this.appendShouldFail) {
      return Promise.reject(new Error("append rejected"));
    }

    return Promise.resolve({
      destination: "Sent",
      uid: 8,
      uidValidity: 43n,
    });
  };

  connect = () => {
    this.connected = true;
    return Promise.resolve();
  };

  fetchAll = async () => [
    {
      flags: new Set<string>(["\\Seen"]),
      internalDate: new Date("2026-05-03T10:00:00.000Z"),
      seq: 1,
      source: Buffer.from(
        [
          "From: Alice <alice@example.com>",
          "To: Work <work@example.com>",
          "Subject: Hello",
          "Date: Sun, 3 May 2026 10:00:00 +0000",
          "",
          "Hello from IMAP.",
        ].join("\r\n")
      ),
      uid: 7,
    },
  ];

  fetchOne = async () => (await this.fetchAll())[0];

  getMailboxLock = (folderPath: string) => {
    this.mailbox = {
      ...this.mailbox,
      path: folderPath,
    };

    return Promise.resolve({
      release: () => undefined,
    });
  };

  list = async () => [
    {
      delimiter: "/",
      flags: new Set<string>(),
      listed: true,
      name: "INBOX",
      parent: [],
      parentPath: "",
      path: "INBOX",
      pathAsListed: "INBOX",
      specialUse: "\\Inbox",
      status: {
        messages: 1,
        path: "INBOX",
        unseen: 0,
      },
      subscribed: true,
    },
    {
      delimiter: "/",
      flags: new Set<string>(),
      listed: true,
      name: "Sent",
      parent: [],
      parentPath: "",
      path: "Sent",
      pathAsListed: "Sent",
      specialUse: "\\Sent",
      status: {
        messages: 0,
        path: "Sent",
        unseen: 0,
      },
      subscribed: true,
    },
  ];

  logout = async () => undefined;
}

class FakeSmtpTransport {
  close = () => undefined;
  proxyUrl: string | undefined;
  verifyCalled = false;

  sendMail = async () =>
    ({
      accepted: ["recipient@example.com"],
      envelope: {
        from: "work@example.com",
        to: ["recipient@example.com"],
      },
      messageId: "<smtp-message@example.com>",
      pending: [],
      rejected: [],
      response: "250 ok",
    }) satisfies SMTPTransport.SentMessageInfo;

  setupProxy = (proxyUrl: string) => {
    this.proxyUrl = proxyUrl;
  };

  verify = () => {
    this.verifyCalled = true;
    return Promise.resolve(true as const);
  };
}

async function createService({
  imapClient = new FakeImapClient(),
  smtpTransport = new FakeSmtpTransport(),
}: {
  imapClient?: FakeImapClient;
  smtpTransport?: FakeSmtpTransport;
} = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "mail-protocol-"));
  const databasePath = getMailDatabasePath(directory);
  const accountStore = new MailAccountStore({
    codec: new TestSecretCodec(),
    connection: openMailDatabase(databasePath),
    databasePath,
    legacyAccountsPath: getMailAccountsPath(directory),
  });
  const saved = await accountStore.save({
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
  });
  const settingsStore = new HostSettingsStore(getHostSettingsPath(directory));
  const imapClientFactory: ImapClientFactory = (_options: ImapFlowOptions) =>
    imapClient;
  const smtpTransportFactory: SmtpTransportFactory = () => smtpTransport;

  return {
    imapClient,
    saved,
    service: new MailProtocolService({
      accountStore,
      imapClientFactory,
      settingsStore,
      smtpTransportFactory,
    }),
    smtpTransport,
  };
}

test("tests IMAP and SMTP connections with the configured account", async () => {
  const { imapClient, saved, service, smtpTransport } = await createService();

  await expect(
    service.testAccountConnection({
      displayName: saved.displayName,
      emailAddress: saved.emailAddress,
      id: saved.id,
      imap: saved.imap,
      smtp: saved.smtp,
    })
  ).resolves.toEqual({
    imap: { status: "connected" },
    smtp: { status: "connected" },
  });
  expect(imapClient.connected).toBe(true);
  expect(smtpTransport.verifyCalled).toBe(true);
});

test("lists folders, syncs summaries, and reads a message body by stable id", async () => {
  const { saved, service } = await createService();

  const folders = await service.listFolders(saved.id);
  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const detail = await service.getMessage(messages[0].id);

  expect(folders.map((folder) => folder.path)).toEqual(["INBOX", "Sent"]);
  expect(messages[0]).toMatchObject({
    accountId: saved.id,
    folderPath: "INBOX",
    preview: "Hello from IMAP.",
    subject: "Hello",
    uid: 7,
    uidValidity: "42",
    unread: false,
  });
  expect(detail.bodyText).toBe("Hello from IMAP.");
});

test("searches locally cached messages after explicit sync", async () => {
  const { saved, service } = await createService();

  await service.listFolders(saved.id);
  await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });

  await expect(service.searchMessages("Hello", 10)).resolves.toMatchObject([
    {
      accountDisplayName: "Work",
      folderName: "INBOX",
      preview: "Hello from IMAP.",
      subject: "Hello",
    },
  ]);
});

test("sends through SMTP and reports Sent-folder append failure explicitly", async () => {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const imapClient = new FakeImapClient();
  imapClient.appendShouldFail = true;
  const { saved, service } = await createService({ imapClient });

  const result = await service.sendMessage({
    accountId: saved.id,
    body: "Body",
    subject: "Subject",
    to: "recipient@example.com",
  });

  expect(result.accepted).toEqual(["recipient@example.com"]);
  expect(result.append).toEqual({
    error: "append rejected",
    status: "failed",
  });
  expect(warnSpy).toHaveBeenCalled();
  warnSpy.mockRestore();
});
