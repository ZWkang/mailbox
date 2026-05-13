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
  type OAuthAccessTokenFetcher,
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
  connectError: Error | undefined;
  connected = false;
  fetchFlags = new Set<string>(["\\Seen"]);
  includeTrashFolder = false;
  messageDeleted = false;
  messageDeleteCalls: Array<{
    options?: { uid?: boolean };
    range: unknown;
  }> = [];
  messageFlagsAddCalls: Array<{
    flags: string[];
    options?: { uid?: boolean };
    range: unknown;
  }> = [];
  messageMoveCalls: Array<{
    destination: string;
    options?: { uid?: boolean };
    range: unknown;
  }> = [];
  messageMoved = false;
  source = Buffer.from(
    [
      "From: Alice <alice@example.com>",
      "To: Work <work@example.com>",
      "Subject: Hello",
      "Date: Sun, 3 May 2026 10:00:00 +0000",
      "",
      "Hello from IMAP.",
    ].join("\r\n")
  );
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
    if (this.connectError) {
      return Promise.reject(this.connectError);
    }

    this.connected = true;
    return Promise.resolve();
  };

  fetchAll = async () => [
    {
      flags: new Set<string>(this.fetchFlags),
      internalDate: new Date("2026-05-03T10:00:00.000Z"),
      seq: 1,
      source: this.source,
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

  list = () => {
    const sourceCount = this.messageDeleted || this.messageMoved ? 0 : 1;
    const unreadCount = sourceCount && !this.fetchFlags.has("\\Seen") ? 1 : 0;
    const folders = [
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
          messages: sourceCount,
          path: "INBOX",
          unseen: unreadCount,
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

    if (!this.includeTrashFolder) {
      return Promise.resolve(folders);
    }

    return Promise.resolve([
      ...folders,
      {
        delimiter: "/",
        flags: new Set<string>(),
        listed: true,
        name: "Deleted",
        parent: [],
        parentPath: "",
        path: "Deleted",
        pathAsListed: "Deleted",
        specialUse: "\\Trash",
        status: {
          messages: this.messageMoved ? 1 : 0,
          path: "Deleted",
          unseen: this.messageMoved && !this.fetchFlags.has("\\Seen") ? 1 : 0,
        },
        subscribed: true,
      },
    ]);
  };

  messageFlagsAdd = (
    range: unknown,
    flags: string[],
    options?: { uid?: boolean }
  ) => {
    this.messageFlagsAddCalls.push({ flags, options, range });
    for (const flag of flags) {
      this.fetchFlags.add(flag);
    }

    return Promise.resolve(true);
  };

  messageDelete = (range: unknown, options?: { uid?: boolean }) => {
    this.messageDeleteCalls.push({ options, range });
    this.messageDeleted = true;

    return Promise.resolve(true);
  };

  messageMove = (
    range: unknown,
    destination: string,
    options?: { uid?: boolean }
  ) => {
    this.messageMoveCalls.push({ destination, options, range });
    this.messageMoved = true;

    return Promise.resolve({
      destination,
      path: this.mailbox.path,
    });
  };

  logout = async () => undefined;
}

class FakeSmtpTransport {
  close = () => undefined;
  proxyUrl: string | undefined;
  verifyError: Error | undefined;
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
    if (this.verifyError) {
      return Promise.reject(this.verifyError);
    }

    return Promise.resolve(true as const);
  };
}

async function createService({
  imapClient = new FakeImapClient(),
  oauthAccessTokenFetcher = vi.fn().mockResolvedValue("access-token"),
  smtpTransport = new FakeSmtpTransport(),
}: {
  imapClient?: FakeImapClient;
  oauthAccessTokenFetcher?: OAuthAccessTokenFetcher;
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
  const attachmentRoot = path.join(directory, "attachments");
  const imapOptions: ImapFlowOptions[] = [];
  const imapClientFactory: ImapClientFactory = (options: ImapFlowOptions) => {
    imapOptions.push(options);
    return imapClient;
  };
  const smtpTransportFactory: SmtpTransportFactory = () => smtpTransport;

  return {
    accountStore,
    imapClient,
    imapOptions,
    attachmentRoot,
    oauthAccessTokenFetcher,
    saved,
    service: new MailProtocolService({
      accountStore,
      attachmentRoot,
      imapClientFactory,
      oauthAccessTokenFetcher,
      settingsStore,
      smtpTransportFactory,
    }),
    smtpTransport,
  };
}

test("tests the IMAP receiving connection with the configured account", async () => {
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
  });
  expect(imapClient.connected).toBe(true);
  expect(smtpTransport.verifyCalled).toBe(false);
});

test("surfaces IMAP connection failure details during account test", async () => {
  const imapClient = new FakeImapClient();
  imapClient.connectError = Object.assign(new Error("Command failed"), {
    response: "3 NO AUTHENTICATE failed.",
  });
  const { saved, service, smtpTransport } = await createService({
    imapClient,
  });

  await expect(
    service.testAccountConnection({
      displayName: saved.displayName,
      emailAddress: saved.emailAddress,
      id: saved.id,
      imap: saved.imap,
      smtp: saved.smtp,
    })
  ).rejects.toThrow(
    "IMAP connection failed: Command failed: 3 NO AUTHENTICATE failed."
  );
  expect(smtpTransport.verifyCalled).toBe(false);
});

test("imports Hotmail accounts with OAuth IMAP validation before saving", async () => {
  const oauthAccessTokenFetcher = vi.fn().mockResolvedValue("imap-token");
  const { imapClient, imapOptions, service } = await createService({
    oauthAccessTokenFetcher,
  });

  const imported = await service.importHotmailAccounts({
    delimiter: "----",
    text: "hot@hotmail.com----mail-password----client-id----refresh-token",
  });

  expect(oauthAccessTokenFetcher).toHaveBeenCalledWith({
    clientId: "client-id",
    refreshToken: "refresh-token",
  });
  expect(imapOptions.at(-1)).toMatchObject({
    auth: {
      accessToken: "imap-token",
      user: "hot@hotmail.com",
    },
    host: "outlook.office365.com",
    port: 993,
    secure: true,
  });
  expect(imapClient.connected).toBe(true);
  expect(imported).toMatchObject([
    {
      emailAddress: "hot@hotmail.com",
      hasOAuthRefreshCredential: true,
      hasPasswordCredential: true,
      incomingAuth: "xoauth2",
      provider: "hotmail",
      smtp: undefined,
    },
  ]);
});

test("surfaces sanitized line-specific Hotmail import validation failures", async () => {
  const oauthAccessTokenFetcher = vi
    .fn()
    .mockRejectedValue(
      new Error("OAuth failed with refresh_token=refresh-token")
    );
  const { service } = await createService({
    oauthAccessTokenFetcher,
  });

  await expect(
    service.importHotmailAccounts({
      delimiter: "----",
      text: "hot@hotmail.com----mail-password----client-id----refresh-token",
    })
  ).rejects.toThrow("Line 1: OAuth failed with refresh_token=***");
});

test("lists folders, syncs summaries, and reads a message body by stable id", async () => {
  const { saved, service } = await createService();

  const folders = await service.listFolders(saved.id);
  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const cachedMessages = await service.listCachedMessages({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const detail = await service.getMessage(messages[0].id);
  const foldersAfterSync = await service.listFolders(saved.id);

  expect(folders.map((folder) => folder.path)).toEqual(["INBOX", "Sent"]);
  expect(folders.map((folder) => folder.hasSynced)).toEqual([false, false]);
  expect(foldersAfterSync).toMatchObject([
    { hasSynced: true, path: "INBOX" },
    { hasSynced: false, path: "Sent" },
  ]);
  expect(messages[0]).toMatchObject({
    accountId: saved.id,
    folderPath: "INBOX",
    preview: "Hello from IMAP.",
    subject: "Hello",
    uid: 7,
    uidValidity: "42",
    unread: false,
  });
  expect(cachedMessages).toMatchObject([
    {
      accountDisplayName: "Work",
      folderName: "INBOX",
      preview: "Hello from IMAP.",
      subject: "Hello",
    },
  ]);
  expect(detail.bodyText).toBe("Hello from IMAP.");
});

test("marks empty folder syncs as synced without fetching message bodies", async () => {
  const imapClient = new FakeImapClient();
  imapClient.mailbox = {
    ...imapClient.mailbox,
    exists: 0,
    uidValidity: 99n,
  };
  const fetchAllSpy = vi.spyOn(imapClient, "fetchAll");
  const { saved, service } = await createService({ imapClient });

  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const folders = await service.listFolders(saved.id);

  expect(messages).toEqual([]);
  expect(fetchAllSpy).not.toHaveBeenCalled();
  expect(folders.find((folder) => folder.path === "INBOX")).toMatchObject({
    hasSynced: true,
  });
});

test("marks an opened unread message as read through IMAP flags and local cache", async () => {
  const imapClient = new FakeImapClient();
  imapClient.fetchFlags = new Set();
  const { saved, service } = await createService({ imapClient });

  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const unreadDetail = await service.getMessage(messages[0].id);
  const readDetail = await service.markMessageRead(messages[0].id);
  const cachedMessages = await service.listCachedMessages({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const folders = await service.listFolders(saved.id);

  expect(unreadDetail.unread).toBe(true);
  expect(imapClient.messageFlagsAddCalls).toEqual([
    {
      flags: ["\\Seen"],
      options: { uid: true },
      range: "7",
    },
  ]);
  expect(readDetail).toMatchObject({
    flags: ["\\Seen"],
    unread: false,
  });
  expect(cachedMessages[0]).toMatchObject({
    flags: ["\\Seen"],
    unread: false,
  });
  expect(folders.find((folder) => folder.path === "INBOX")).toMatchObject({
    unreadCount: 0,
  });
});

test("moves a cached message to the IMAP trash folder and removes the stale local id", async () => {
  const imapClient = new FakeImapClient();
  imapClient.fetchFlags = new Set();
  imapClient.includeTrashFolder = true;
  const { saved, service } = await createService({ imapClient });

  await service.listFolders(saved.id);
  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const result = await service.moveMessageToTrash(messages[0].id);
  const cachedInboxMessages = await service.listCachedMessages({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const folders = await service.listFolders(saved.id);

  expect(imapClient.messageMoveCalls).toEqual([
    {
      destination: "Deleted",
      options: { uid: true },
      range: "7",
    },
  ]);
  expect(result).toEqual({
    accountId: saved.id,
    destinationFolderPath: "Deleted",
    messageId: messages[0].id,
    sourceFolderPath: "INBOX",
    wasUnread: true,
  });
  expect(cachedInboxMessages).toEqual([]);
  expect(folders.find((folder) => folder.path === "INBOX")).toMatchObject({
    totalCount: 0,
    unreadCount: 0,
  });
  expect(folders.find((folder) => folder.path === "Deleted")).toMatchObject({
    totalCount: 1,
    unreadCount: 1,
  });
});

test("moves a cached trash message back to the IMAP inbox folder", async () => {
  const imapClient = new FakeImapClient();
  imapClient.fetchFlags = new Set();
  imapClient.includeTrashFolder = true;
  const { saved, service } = await createService({ imapClient });

  await service.listFolders(saved.id);
  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "Deleted",
    limit: 10,
  });
  const result = await service.moveMessageToInbox(messages[0].id);
  const cachedTrashMessages = await service.listCachedMessages({
    accountId: saved.id,
    folderPath: "Deleted",
    limit: 10,
  });

  expect(imapClient.messageMoveCalls).toEqual([
    {
      destination: "INBOX",
      options: { uid: true },
      range: "7",
    },
  ]);
  expect(result).toEqual({
    accountId: saved.id,
    destinationFolderPath: "INBOX",
    messageId: messages[0].id,
    sourceFolderPath: "Deleted",
    wasUnread: true,
  });
  expect(cachedTrashMessages).toEqual([]);
});

test("deletes a cached message through IMAP expunge and clears the local cache", async () => {
  const imapClient = new FakeImapClient();
  imapClient.fetchFlags = new Set();
  const { saved, service } = await createService({ imapClient });

  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const result = await service.deleteMessage(messages[0].id);
  const cachedInboxMessages = await service.listCachedMessages({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const folders = await service.listFolders(saved.id);

  expect(imapClient.messageDeleteCalls).toEqual([
    {
      options: { uid: true },
      range: "7",
    },
  ]);
  expect(result).toEqual({
    accountId: saved.id,
    messageId: messages[0].id,
    sourceFolderPath: "INBOX",
    wasUnread: true,
  });
  expect(cachedInboxMessages).toEqual([]);
  expect(folders.find((folder) => folder.path === "INBOX")).toMatchObject({
    totalCount: 0,
    unreadCount: 0,
  });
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

test("converts html-only mail into readable cached body text", async () => {
  const imapClient = new FakeImapClient();
  imapClient.source = Buffer.from(
    [
      "From: Alice <alice@example.com>",
      "To: Work <work@example.com>",
      "Subject: HTML Only",
      "Date: Sun, 3 May 2026 10:00:00 +0000",
      "Content-Type: text/html; charset=utf-8",
      "",
      "<html><body><p>Hello <strong>HTML</strong> body.</p></body></html>",
    ].join("\r\n")
  );
  const { saved, service } = await createService({ imapClient });

  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const detail = await service.getMessage(messages[0].id);

  expect(messages[0].preview).toBe("Hello HTML body.");
  expect(detail.bodyText).toBe("Hello HTML body.");
});

test("stores original html bodies and persists downloadable attachments", async () => {
  const imapClient = new FakeImapClient();
  imapClient.source = Buffer.from(
    [
      "From: Alice <alice@example.com>",
      "To: Work <work@example.com>",
      "Subject: HTML With Attachment",
      "Date: Sun, 3 May 2026 10:00:00 +0000",
      'Content-Type: multipart/mixed; boundary="mixed-boundary"',
      "",
      "--mixed-boundary",
      "Content-Type: text/html; charset=utf-8",
      "",
      '<html><body><p>Hello <strong>HTML</strong> body.</p><script>alert("x")</script><img src="https://tracker.example/pixel.png"></body></html>',
      "--mixed-boundary",
      'Content-Type: text/plain; name="notes.txt"',
      'Content-Disposition: attachment; filename="notes.txt"',
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from("Attachment body.", "utf8").toString("base64"),
      "--mixed-boundary--",
    ].join("\r\n")
  );
  const { accountStore, attachmentRoot, saved, service } = await createService({
    imapClient,
  });

  const messages = await service.syncFolder({
    accountId: saved.id,
    folderPath: "INBOX",
    limit: 10,
  });
  const detail = await service.getMessage(messages[0].id);
  const attachment = detail.attachments[0];

  expect(detail.bodyHtml).toContain("<strong>HTML</strong>");
  expect(detail.bodyHtml).toContain("<script");
  expect(detail.bodyHtml).toContain("tracker.example");
  expect(detail.bodyText).toBe("Hello HTML body.");
  expect(attachment).toMatchObject({
    contentType: "text/plain",
    name: "notes.txt",
    related: false,
    size: "Attachment body.".length,
  });
  expect(attachment.filePath).toContain(attachmentRoot);
  await expect(fs.readFile(attachment.filePath ?? "", "utf8")).resolves.toBe(
    "Attachment body."
  );
  await expect(
    service.getAttachmentDownload({
      attachmentId: attachment.id,
      messageId: detail.id,
    })
  ).resolves.toMatchObject({
    filePath: attachment.filePath,
    name: "notes.txt",
  });

  accountStore.cacheSyncedMessages({
    accountId: saved.id,
    folderPath: "INBOX",
    messages: [
      {
        ...detail,
        attachments: detail.attachments.map((item) => ({
          ...item,
          filePath: undefined,
        })),
      },
    ],
    uidValidity: "42",
  });
  expect(
    accountStore.getCachedMessage(detail.id)?.attachments[0]?.filePath
  ).toBeUndefined();

  const recachedAttachment = await service.getAttachmentDownload({
    attachmentId: attachment.id,
    messageId: detail.id,
  });

  expect(recachedAttachment).toMatchObject({
    name: "notes.txt",
  });
  expect(recachedAttachment.filePath).toContain(attachmentRoot);
  expect(
    accountStore.getCachedMessage(detail.id)?.attachments[0]?.filePath
  ).toBe(recachedAttachment.filePath);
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
