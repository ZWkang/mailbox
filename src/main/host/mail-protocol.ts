import { Buffer } from "node:buffer";
import type {
  AppendResponseObject,
  FetchMessageObject,
  ImapFlowOptions,
  ListResponse,
  MailboxObject,
} from "imapflow";
import { ImapFlow } from "imapflow";
import type { AddressObject, ParsedMail } from "mailparser";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import type {
  MailAccount,
  MailAddress,
  MailAttachment,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  SaveMailAccountInput,
  SendMailMessageInput,
  SendMailMessageOutput,
  SyncMailFolderInput,
  TestMailAccountConnectionOutput,
} from "@/ipc/mail/schemas";
import { mailLog } from "./logger";
import type {
  MailAccountStore,
  MailAccountWithSecrets,
} from "./mail-account-store";
import { parseNoProxyRules, shouldBypassProxy } from "./network-proxy-utils";
import type { HostSettingsStore } from "./settings-store";

interface ImapClientLike {
  append(
    path: string,
    content: string | Buffer,
    flags?: string[],
    idate?: Date | string
  ): Promise<AppendResponseObject | false>;
  connect(): Promise<void>;
  fetchAll(
    range: string,
    query: {
      envelope?: boolean;
      flags?: boolean;
      internalDate?: boolean;
      source?: boolean;
      uid?: boolean;
    },
    options?: { uid?: boolean }
  ): Promise<FetchMessageObject[]>;
  fetchOne(
    seq: string,
    query: {
      envelope?: boolean;
      flags?: boolean;
      internalDate?: boolean;
      source?: boolean;
      uid?: boolean;
    },
    options?: { uid?: boolean }
  ): Promise<FetchMessageObject | false>;
  getMailboxLock(
    path: string,
    options?: { readOnly?: boolean }
  ): Promise<{ release(): void }>;
  list(options?: {
    statusQuery?: { messages?: boolean; unseen?: boolean };
  }): Promise<ListResponse[]>;
  logout(): Promise<void>;
  mailbox: MailboxObject | false;
}

interface SmtpTransportLike {
  close?(): void;
  sendMail(options: Mail.Options): Promise<SMTPTransport.SentMessageInfo>;
  setupProxy?(proxyUrl: string): void;
  verify(): Promise<true>;
}

export type ImapClientFactory = (options: ImapFlowOptions) => ImapClientLike;
export type SmtpTransportFactory = (
  options: SMTPTransport.Options
) => SmtpTransportLike;

interface MessageReference {
  accountId: string;
  folderPath: string;
  uid: number;
  uidValidity: string;
}

interface MailProtocolServiceOptions {
  accountStore: MailAccountStore;
  imapClientFactory?: ImapClientFactory;
  settingsStore: HostSettingsStore;
  smtpTransportFactory?: SmtpTransportFactory;
}

const DEFAULT_CLIENT_INFO = Object.freeze({
  name: "mailbox",
  vendor: "mailbox",
  version: "1.0.0",
});

function createDefaultImapClient(options: ImapFlowOptions): ImapClientLike {
  return new ImapFlow(options);
}

function createDefaultSmtpTransport(
  options: SMTPTransport.Options
): SmtpTransportLike {
  return nodemailer.createTransport(options);
}

function encodeMessageId(reference: MessageReference): string {
  return `mail:${Buffer.from(JSON.stringify(reference)).toString("base64url")}`;
}

function decodeMessageId(messageId: string): MessageReference {
  if (!messageId.startsWith("mail:")) {
    throw new Error(`Unsupported mail message id: ${messageId}`);
  }

  const raw = Buffer.from(messageId.slice(5), "base64url").toString("utf8");
  const parsed = JSON.parse(raw) as MessageReference;

  if (
    !(parsed.accountId && parsed.folderPath && parsed.uidValidity) ||
    typeof parsed.uid !== "number"
  ) {
    throw new Error(`Invalid mail message id payload: ${messageId}`);
  }

  return parsed;
}

function normalizeDate(value: Date | string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function normalizeAddressObject(
  addressObject: AddressObject | AddressObject[] | undefined
): MailAddress[] {
  if (!addressObject) {
    return [];
  }

  const objects = Array.isArray(addressObject)
    ? addressObject
    : [addressObject];
  return objects.flatMap((object) =>
    object.value.flatMap((value) =>
      value.group
        ? value.group.map((grouped) => ({
            address: grouped.address,
            name: grouped.name,
          }))
        : [
            {
              address: value.address,
              name: value.name,
            },
          ]
    )
  );
}

function normalizeAttachments(mail: ParsedMail): MailAttachment[] {
  return mail.attachments.map((attachment, index) => ({
    contentDisposition: attachment.contentDisposition,
    contentType: attachment.contentType,
    id: attachment.checksum || `attachment-${index + 1}`,
    name: attachment.filename,
    size: attachment.size,
  }));
}

function normalizeFlags(flags: Set<string> | undefined): string[] {
  return [...(flags ?? new Set<string>())];
}

function makePreview(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().slice(0, 180);
}

async function parseFetchMessage(
  accountId: string,
  folderPath: string,
  uidValidity: string,
  message: FetchMessageObject
): Promise<MailMessageDetail> {
  const parsed = message.source
    ? await simpleParser(message.source)
    : ({
        attachments: [],
        headerLines: [],
        headers: new Map(),
        html: false,
        subject: message.envelope?.subject,
      } satisfies ParsedMail);
  const flags = normalizeFlags(message.flags);
  const bodyText = parsed.text ?? "";
  const attachments = normalizeAttachments(parsed);

  return {
    accountId,
    attachments,
    bodyText,
    date: normalizeDate(parsed.date ?? message.internalDate),
    flags,
    folderPath,
    from: normalizeAddressObject(parsed.from),
    hasAttachments: attachments.length > 0,
    id: encodeMessageId({
      accountId,
      folderPath,
      uid: message.uid,
      uidValidity,
    }),
    preview: makePreview(bodyText),
    starred: flags.includes("\\Flagged"),
    subject: parsed.subject ?? message.envelope?.subject ?? "(no subject)",
    to: normalizeAddressObject(parsed.to),
    uid: message.uid,
    uidValidity,
    unread: !flags.includes("\\Seen"),
  };
}

function toSummary(detail: MailMessageDetail): MailMessageSummary {
  const { bodyText: _bodyText, ...summary } = detail;
  return summary;
}

function getOpenedMailbox(client: ImapClientLike): MailboxObject {
  if (!client.mailbox) {
    throw new Error("IMAP mailbox was not opened.");
  }

  return client.mailbox;
}

function toMailFolder(accountId: string, folder: ListResponse): MailFolder {
  return {
    accountId,
    name: folder.name,
    path: folder.path,
    specialUse: folder.specialUse,
    totalCount: folder.status?.messages ?? 0,
    unreadCount: folder.status?.unseen ?? 0,
  };
}

function selectDefaultFolder(folders: MailFolder[]): MailFolder | undefined {
  return (
    folders.find((folder) => folder.specialUse?.toLowerCase() === "\\inbox") ??
    folders.find((folder) => folder.path.toLowerCase() === "inbox") ??
    folders[0]
  );
}

function selectSentFolder(folders: MailFolder[]): MailFolder | undefined {
  return (
    folders.find((folder) => folder.specialUse?.toLowerCase() === "\\sent") ??
    folders.find((folder) => folder.path.toLowerCase() === "sent")
  );
}

function normalizeMailAddress(value: string | Mail.Address): string {
  if (typeof value === "string") {
    return value;
  }

  return value.address ?? "";
}

function buildRawSentMessage({
  account,
  input,
  messageId,
}: {
  account: MailAccountWithSecrets;
  input: SendMailMessageInput;
  messageId: string;
}): string {
  return [
    `From: ${account.displayName} <${account.emailAddress}>`,
    `To: ${input.to}`,
    `Subject: ${input.subject.replaceAll(/\r?\n/g, " ")}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    input.body,
  ].join("\r\n");
}

export class MailProtocolService {
  private readonly accountStore: MailAccountStore;

  private readonly imapClientFactory: ImapClientFactory;

  private readonly settingsStore: HostSettingsStore;

  private readonly smtpTransportFactory: SmtpTransportFactory;

  constructor({
    accountStore,
    imapClientFactory = createDefaultImapClient,
    settingsStore,
    smtpTransportFactory = createDefaultSmtpTransport,
  }: MailProtocolServiceOptions) {
    this.accountStore = accountStore;
    this.imapClientFactory = imapClientFactory;
    this.settingsStore = settingsStore;
    this.smtpTransportFactory = smtpTransportFactory;
  }

  listAccounts(): Promise<MailAccount[]> {
    return this.accountStore.list();
  }

  saveAccount(input: SaveMailAccountInput): Promise<MailAccount> {
    return this.accountStore.save(input);
  }

  deleteAccount(accountId: string): Promise<{ deleted: boolean }> {
    return this.accountStore.delete(accountId);
  }

  async testAccountConnection(
    input: SaveMailAccountInput
  ): Promise<TestMailAccountConnectionOutput> {
    const account = await this.accountStore.resolveCandidateWithSecrets(input);

    await this.withImapClient(account, async () => undefined);
    await this.withSmtpTransport(account, async (transport) => {
      await transport.verify();
    });

    return {
      imap: {
        status: "connected",
      },
      smtp: {
        status: "connected",
      },
    };
  }

  async listFolders(accountId: string): Promise<MailFolder[]> {
    const account = await this.accountStore.getAccountWithSecrets(accountId);

    return this.withImapClient(account, async (client) => {
      const folders = await client.list({
        statusQuery: {
          messages: true,
          unseen: true,
        },
      });

      const result = folders.map((folder) => toMailFolder(accountId, folder));
      this.accountStore.upsertFolders(accountId, result);

      return result;
    });
  }

  async syncFolder({
    accountId,
    folderPath,
    limit,
  }: SyncMailFolderInput): Promise<MailMessageSummary[]> {
    const account = await this.accountStore.getAccountWithSecrets(accountId);

    return this.withImapClient(account, async (client) => {
      const lock = await client.getMailboxLock(folderPath, { readOnly: true });
      try {
        const mailbox = getOpenedMailbox(client);
        if (mailbox.exists === 0) {
          return [];
        }

        const start = Math.max(1, mailbox.exists - limit + 1);
        const messages = await client.fetchAll(
          `${start}:*`,
          {
            envelope: true,
            flags: true,
            internalDate: true,
            source: true,
            uid: true,
          },
          { uid: false }
        );
        const uidValidity = mailbox.uidValidity.toString();
        const details = await Promise.all(
          messages.map((message) =>
            parseFetchMessage(accountId, folderPath, uidValidity, message)
          )
        );

        this.accountStore.cacheSyncedMessages({
          accountId,
          folderPath,
          messages: details,
          uidValidity,
        });

        return details
          .map(toSummary)
          .toSorted((left, right) =>
            (right.date ?? "").localeCompare(left.date ?? "")
          );
      } finally {
        lock.release();
      }
    });
  }

  async getMessage(messageId: string): Promise<MailMessageDetail> {
    const cached = this.accountStore.getCachedMessage(messageId);
    if (cached) {
      return cached;
    }

    const reference = decodeMessageId(messageId);
    const account = await this.accountStore.getAccountWithSecrets(
      reference.accountId
    );

    return this.withImapClient(account, async (client) => {
      const lock = await client.getMailboxLock(reference.folderPath, {
        readOnly: true,
      });
      try {
        const mailbox = getOpenedMailbox(client);
        const uidValidity = mailbox.uidValidity.toString();

        if (uidValidity !== reference.uidValidity) {
          throw new Error(
            `Mailbox UIDVALIDITY changed for ${reference.folderPath}; message must be refreshed.`
          );
        }

        const message = await client.fetchOne(
          String(reference.uid),
          {
            envelope: true,
            flags: true,
            internalDate: true,
            source: true,
            uid: true,
          },
          { uid: true }
        );

        if (!message) {
          throw new Error(`Mail message not found: ${messageId}`);
        }

        const detail = await parseFetchMessage(
          reference.accountId,
          reference.folderPath,
          reference.uidValidity,
          message
        );
        this.accountStore.cacheSyncedMessages({
          accountId: reference.accountId,
          folderPath: reference.folderPath,
          messages: [detail],
          uidValidity: reference.uidValidity,
        });

        return detail;
      } finally {
        lock.release();
      }
    });
  }

  searchMessages(query: string, limit: number): Promise<MailMessageSummary[]> {
    return Promise.resolve(this.accountStore.searchMessages(query, limit));
  }

  async sendMessage(
    input: SendMailMessageInput
  ): Promise<SendMailMessageOutput> {
    const account = await this.accountStore.getAccountWithSecrets(
      input.accountId
    );
    const info = await this.withSmtpTransport(account, (transport) =>
      transport.sendMail({
        from: {
          address: account.emailAddress,
          name: account.displayName,
        },
        subject: input.subject,
        text: input.body,
        to: input.to,
      })
    );
    const accepted = info.accepted.map(normalizeMailAddress).filter(Boolean);
    const rejected = info.rejected.map(normalizeMailAddress).filter(Boolean);
    const messageId = info.messageId || `<${cryptoRandomMessageId()}>`;
    const append = await this.appendSentMessage(account, input, messageId);

    return {
      accepted,
      append,
      messageId,
      rejected,
      response: info.response,
    };
  }

  async getDefaultFolder(accountId: string): Promise<MailFolder | undefined> {
    const folders = await this.listFolders(accountId);
    return selectDefaultFolder(folders);
  }

  private async appendSentMessage(
    account: MailAccountWithSecrets,
    input: SendMailMessageInput,
    messageId: string
  ): Promise<SendMailMessageOutput["append"]> {
    try {
      const folders = await this.listFolders(account.id);
      const sentFolder = selectSentFolder(folders);

      if (!sentFolder) {
        return {
          reason: "No IMAP Sent folder was found.",
          status: "skipped",
        };
      }

      const raw = buildRawSentMessage({ account, input, messageId });
      const result = await this.withImapClient(account, (client) =>
        client.append(sentFolder.path, Buffer.from(raw, "utf8"), ["\\Seen"])
      );

      if (!result) {
        return {
          error: "IMAP APPEND returned no result.",
          status: "failed",
        };
      }

      return {
        folderPath: sentFolder.path,
        status: "appended",
        uid: result.uid,
        uidValidity: result.uidValidity?.toString(),
      };
    } catch (error) {
      mailLog.warn("Sent mail append failed", error);
      return {
        error: error instanceof Error ? error.message : String(error),
        status: "failed",
      };
    }
  }

  private async buildMailProxy(
    protocol: "imap" | "smtp",
    host: string,
    port: number
  ): Promise<string | undefined> {
    const settings = await this.settingsStore.read();
    const proxy = settings.proxy.httpsProxy ?? settings.proxy.httpProxy;

    if (!(settings.proxy.enabled && proxy)) {
      return undefined;
    }

    const targetUrl = `${protocol}://${host}:${port}`;
    if (
      shouldBypassProxy(targetUrl, parseNoProxyRules(settings.proxy.noProxy))
    ) {
      return undefined;
    }

    return proxy;
  }

  private async createImapClient(
    account: MailAccountWithSecrets
  ): Promise<ImapClientLike> {
    const proxy = await this.buildMailProxy(
      "imap",
      account.imap.host,
      account.imap.port
    );

    return this.imapClientFactory({
      auth: {
        pass: account.imap.password,
        user: account.imap.username,
      },
      clientInfo: DEFAULT_CLIENT_INFO,
      host: account.imap.host,
      logger: false,
      port: account.imap.port,
      proxy,
      secure: account.imap.secure,
    });
  }

  private async withImapClient<T>(
    account: MailAccountWithSecrets,
    run: (client: ImapClientLike) => Promise<T>
  ): Promise<T> {
    const client = await this.createImapClient(account);

    await client.connect();
    try {
      return await run(client);
    } finally {
      await client.logout().catch((error: unknown) => {
        mailLog.warn("Failed to logout IMAP client", error);
      });
    }
  }

  private async withSmtpTransport<T>(
    account: MailAccountWithSecrets,
    run: (transport: SmtpTransportLike) => Promise<T>
  ): Promise<T> {
    const transport = this.smtpTransportFactory({
      auth: {
        pass: account.smtp.password,
        user: account.smtp.username,
      },
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
    });
    const proxy = await this.buildMailProxy(
      "smtp",
      account.smtp.host,
      account.smtp.port
    );

    if (proxy) {
      if (!transport.setupProxy) {
        throw new Error("SMTP transport does not expose proxy setup support.");
      }
      transport.setupProxy(proxy);
    }

    try {
      return await run(transport);
    } finally {
      transport.close?.();
    }
  }
}

function cryptoRandomMessageId(): string {
  return `${Date.now()}.${Math.random().toString(36).slice(2)}@mailbox.local`;
}
