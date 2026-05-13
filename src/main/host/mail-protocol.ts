import { Buffer } from "node:buffer";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { htmlToText } from "html-to-text";
import type {
  AppendResponseObject,
  CopyResponseObject,
  FetchMessageObject,
  ImapFlowOptions,
  ListResponse,
  MailboxObject,
} from "imapflow";
import { ImapFlow } from "imapflow";
import type { AddressObject, Attachment, ParsedMail } from "mailparser";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import type {
  DeleteMailMessageOutput,
  DownloadMailAttachmentInput,
  ImportHotmailAccountsInput,
  ListCachedMailMessagesInput,
  MailAccount,
  MailAddress,
  MailAttachment,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  MoveMailMessageToInboxOutput,
  MoveMailMessageToTrashOutput,
  SaveMailAccountInput,
  SendMailMessageInput,
  SendMailMessageOutput,
  SyncMailFolderInput,
  TestMailAccountConnectionOutput,
} from "@/ipc/mail/schemas";
import { parseHotmailImportBatch } from "./hotmail-import";
import { mailLog } from "./logger";
import type {
  HotmailImportCandidate,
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
  messageDelete(
    range: string | number[] | Record<string, unknown>,
    options?: { uid?: boolean }
  ): Promise<boolean>;
  messageFlagsAdd(
    range: string | number[] | Record<string, unknown>,
    flags: string[],
    options?: { uid?: boolean }
  ): Promise<boolean>;
  messageMove(
    range: string | number[] | Record<string, unknown>,
    destination: string,
    options?: { uid?: boolean }
  ): Promise<CopyResponseObject | false>;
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
export type OAuthAccessTokenFetcher = (input: {
  clientId: string;
  refreshToken: string;
}) => Promise<string>;

interface MessageReference {
  accountId: string;
  folderPath: string;
  uid: number;
  uidValidity: string;
}

interface MailProtocolServiceOptions {
  accountStore: MailAccountStore;
  attachmentRoot: string;
  imapClientFactory?: ImapClientFactory;
  oauthAccessTokenFetcher?: OAuthAccessTokenFetcher;
  settingsStore: HostSettingsStore;
  smtpTransportFactory?: SmtpTransportFactory;
}

const DEFAULT_CLIENT_INFO = Object.freeze({
  name: "mailbox",
  vendor: "mailbox",
  version: "1.0.0",
});

const HOTMAIL_IMAP_SCOPE =
  "https://outlook.office.com/IMAP.AccessAsUser.All offline_access";

const TRASH_FOLDER_PATHS = new Set(["deleted", "deleted items", "trash"]);

function createDefaultImapClient(options: ImapFlowOptions): ImapClientLike {
  return new ImapFlow(options);
}

function createDefaultSmtpTransport(
  options: SMTPTransport.Options
): SmtpTransportLike {
  return nodemailer.createTransport(options);
}

function getObjectField(value: unknown, field: string): string | undefined {
  if (!(value && typeof value === "object" && field in value)) {
    return undefined;
  }

  const fieldValue = (value as Record<string, unknown>)[field];
  return typeof fieldValue === "string" && fieldValue.trim()
    ? fieldValue.trim()
    : undefined;
}

function formatOAuthTokenError(payload: unknown, status: number): string {
  const code = getObjectField(payload, "error");
  const description = getObjectField(payload, "error_description");

  if (code && description) {
    return `${code}: ${description}`;
  }

  if (code) {
    return code;
  }

  return `HTTP ${status}`;
}

async function readTokenResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function fetchHotmailAccessToken({
  clientId,
  refreshToken,
}: {
  clientId: string;
  refreshToken: string;
}): Promise<string> {
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    scope: HOTMAIL_IMAP_SCOPE,
  });
  const response = await fetch(
    "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
    {
      body,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
      },
      method: "POST",
    }
  );
  const payload = await readTokenResponse(response);

  if (!response.ok) {
    throw new Error(
      `OAuth token exchange failed: ${formatOAuthTokenError(
        payload,
        response.status
      )}`
    );
  }

  const accessToken = getObjectField(payload, "access_token");
  if (!accessToken) {
    throw new Error("OAuth token exchange failed: missing access_token.");
  }

  return accessToken;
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

function safeFileName(value: string | undefined): string {
  const name = (value ?? "attachment")
    .split("")
    .map((character) =>
      character.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(character)
        ? "_"
        : character
    )
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  return name || "attachment";
}

function hashPathSegment(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function createAttachmentId(attachment: Attachment, index: number): string {
  return attachment.checksum || `attachment-${index + 1}`;
}

function createAttachmentFilePath({
  accountId,
  attachment,
  attachmentRoot,
  folderPath,
  index,
  uid,
  uidValidity,
}: {
  accountId: string;
  attachment: Attachment;
  attachmentRoot: string;
  folderPath: string;
  index: number;
  uid: number;
  uidValidity: string;
}): string {
  return path.join(
    attachmentRoot,
    accountId,
    hashPathSegment(folderPath),
    uidValidity,
    String(uid),
    `${String(index + 1).padStart(2, "0")}-${safeFileName(attachment.filename)}`
  );
}

async function persistAttachments({
  accountId,
  attachmentRoot,
  folderPath,
  mail,
  uid,
  uidValidity,
}: {
  accountId: string;
  attachmentRoot: string;
  folderPath: string;
  mail: ParsedMail;
  uid: number;
  uidValidity: string;
}): Promise<MailAttachment[]> {
  return await Promise.all(
    mail.attachments.map(async (attachment, index) => {
      const filePath = createAttachmentFilePath({
        accountId,
        attachment,
        attachmentRoot,
        folderPath,
        index,
        uid,
        uidValidity,
      });

      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, attachment.content);

      return {
        contentDisposition: attachment.contentDisposition,
        contentId: attachment.contentId,
        contentType: attachment.contentType,
        filePath,
        id: createAttachmentId(attachment, index),
        name: attachment.filename,
        related: Boolean(attachment.related),
        size: attachment.size,
      };
    })
  );
}

function createInlineCidMap(mail: ParsedMail): Map<string, string> {
  return new Map(
    mail.attachments.flatMap((attachment) =>
      attachment.cid
        ? [
            [
              attachment.cid,
              `data:${attachment.contentType};base64,${attachment.content.toString(
                "base64"
              )}`,
            ],
          ]
        : []
    )
  );
}

function replaceInlineCidSources(html: string, mail: ParsedMail): string {
  const cidMap = createInlineCidMap(mail);
  if (cidMap.size === 0) {
    return html;
  }

  return html.replace(
    /(["'(])cid:([^"')\s>]+)/gi,
    (match: string, quote: string, cid: string) => {
      const dataUrl = cidMap.get(decodeURIComponent(cid));
      return dataUrl ? `${quote}${dataUrl}` : match;
    }
  );
}

function normalizeFlags(flags: Set<string> | undefined): string[] {
  return [...(flags ?? new Set<string>())];
}

function makePreview(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().slice(0, 180);
}

function getMessageBodyText(
  parsedText: string | undefined,
  bodyHtml: string | undefined
): string {
  if (parsedText?.trim()) {
    return parsedText;
  }

  if (bodyHtml) {
    return htmlToText(bodyHtml, {
      selectors: [{ format: "skip", selector: "img" }],
      wordwrap: false,
    }).trim();
  }

  return "";
}

async function parseFetchMessage(
  accountId: string,
  attachmentRoot: string,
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
  const bodyHtml =
    typeof parsed.html === "string"
      ? replaceInlineCidSources(parsed.html, parsed)
      : undefined;
  const bodyText = getMessageBodyText(parsed.text, bodyHtml);
  const attachments = await persistAttachments({
    accountId,
    attachmentRoot,
    folderPath,
    mail: parsed,
    uid: message.uid,
    uidValidity,
  });
  const visibleAttachmentCount = attachments.filter(
    (attachment) => !attachment.related
  ).length;

  return {
    accountId,
    attachments,
    bodyHtml,
    bodyText,
    date: normalizeDate(parsed.date ?? message.internalDate),
    flags,
    folderPath,
    from: normalizeAddressObject(parsed.from),
    hasAttachments: visibleAttachmentCount > 0,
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

function findDownloadableAttachment(
  message: MailMessageDetail,
  attachmentId: string
): MailAttachment {
  const attachment = message.attachments.find(
    (item) => item.id === attachmentId
  );
  if (!attachment) {
    throw new Error(`Mail attachment not found: ${attachmentId}`);
  }

  if (attachment.related) {
    throw new Error(
      `Inline mail attachment is not downloadable: ${attachmentId}`
    );
  }

  return attachment;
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
    hasSynced: false,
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

function selectTrashFolder(folders: MailFolder[]): MailFolder | undefined {
  return (
    folders.find((folder) => folder.specialUse?.toLowerCase() === "\\trash") ??
    folders.find((folder) =>
      TRASH_FOLDER_PATHS.has(folder.path.trim().toLowerCase())
    )
  );
}

function normalizeMailAddress(value: string | Mail.Address): string {
  if (typeof value === "string") {
    return value;
  }

  return value.address ?? "";
}

function getErrorField(error: unknown, field: string): string | undefined {
  if (!(error && typeof error === "object" && field in error)) {
    return undefined;
  }

  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function formatProtocolError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const response = getErrorField(error, "response");

  if (response && message === "Command failed") {
    return `${message}: ${response}`;
  }

  if (response && message.startsWith("Invalid login:")) {
    return `Invalid login: ${response}`;
  }

  if (response && !message.includes(response)) {
    return `${message}: ${response}`;
  }

  return message;
}

function scrubSensitiveValue(message: string, value: string): string {
  return value ? message.split(value).join("***") : message;
}

function sanitizeProviderError(
  error: unknown,
  candidate?: HotmailImportCandidate
): string {
  let message = formatProtocolError(error)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1***")
    .replace(
      /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|token|secret|password|client[_-]?id)(\s*[:=]\s*["']?)([^"',\s}]+)/gi,
      "$1$2***"
    );

  if (candidate) {
    message = scrubSensitiveValue(message, candidate.password);
    message = scrubSensitiveValue(message, candidate.clientId);
    message = scrubSensitiveValue(message, candidate.refreshToken);
  }

  return message;
}

function mailConnectionError(protocol: "IMAP" | "SMTP", error: unknown): Error {
  return new Error(
    `${protocol} connection failed: ${formatProtocolError(error)}`,
    {
      cause: error,
    }
  );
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

  private readonly attachmentRoot: string;

  private readonly imapClientFactory: ImapClientFactory;

  private readonly oauthAccessTokenFetcher: OAuthAccessTokenFetcher;

  private readonly settingsStore: HostSettingsStore;

  private readonly smtpTransportFactory: SmtpTransportFactory;

  constructor({
    accountStore,
    attachmentRoot,
    imapClientFactory = createDefaultImapClient,
    oauthAccessTokenFetcher = fetchHotmailAccessToken,
    settingsStore,
    smtpTransportFactory = createDefaultSmtpTransport,
  }: MailProtocolServiceOptions) {
    this.accountStore = accountStore;
    this.attachmentRoot = attachmentRoot;
    this.imapClientFactory = imapClientFactory;
    this.oauthAccessTokenFetcher = oauthAccessTokenFetcher;
    this.settingsStore = settingsStore;
    this.smtpTransportFactory = smtpTransportFactory;
  }

  listAccounts(): Promise<MailAccount[]> {
    return this.accountStore.list();
  }

  saveAccount(input: SaveMailAccountInput): Promise<MailAccount> {
    return this.accountStore.save(input);
  }

  async importHotmailAccounts(
    input: ImportHotmailAccountsInput
  ): Promise<MailAccount[]> {
    const candidates = parseHotmailImportBatch(input);

    for (const candidate of candidates) {
      const account =
        this.accountStore.resolveHotmailCandidateWithSecrets(candidate);

      try {
        await this.withImapClient(account, async (client) => {
          await client.list();
        });
      } catch (error) {
        throw new Error(
          `Line ${candidate.lineNumber}: ${sanitizeProviderError(
            error,
            candidate
          )}`,
          { cause: error }
        );
      }
    }

    return this.accountStore.importHotmailAccounts(candidates);
  }

  deleteAccount(accountId: string): Promise<{ deleted: boolean }> {
    return this.accountStore.delete(accountId);
  }

  async testAccountConnection(
    input: SaveMailAccountInput
  ): Promise<TestMailAccountConnectionOutput> {
    const account = await this.accountStore.resolveCandidateWithSecrets(input);

    try {
      await this.withImapClient(account, async () => undefined);
    } catch (error) {
      throw mailConnectionError("IMAP", error);
    }

    return {
      imap: {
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

      return this.accountStore.hydrateFolderSyncStates(accountId, result);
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
        const uidValidity = mailbox.uidValidity.toString();
        if (mailbox.exists === 0) {
          this.accountStore.cacheSyncedMessages({
            accountId,
            folderPath,
            messages: [],
            uidValidity,
          });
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
        const details = await Promise.all(
          messages.map((message) =>
            parseFetchMessage(
              accountId,
              this.attachmentRoot,
              folderPath,
              uidValidity,
              message
            )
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

  getMessage(messageId: string): Promise<MailMessageDetail> {
    const cached = this.accountStore.getCachedMessage(messageId);
    if (cached) {
      return Promise.resolve(cached);
    }

    return this.fetchMessageFromRemote(messageId);
  }

  private async fetchMessageFromRemote(
    messageId: string
  ): Promise<MailMessageDetail> {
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
          this.attachmentRoot,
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

  async getAttachmentDownload({
    attachmentId,
    messageId,
  }: DownloadMailAttachmentInput): Promise<{ filePath: string; name: string }> {
    let message =
      this.accountStore.getCachedMessage(messageId) ??
      (await this.fetchMessageFromRemote(messageId));
    let attachment = findDownloadableAttachment(message, attachmentId);

    if (!attachment.filePath) {
      message = await this.fetchMessageFromRemote(messageId);
      attachment = findDownloadableAttachment(message, attachmentId);
    }

    if (!attachment.filePath) {
      throw new Error(
        `Mail attachment file is not cached: ${messageId}/${attachmentId}`
      );
    }

    return {
      filePath: attachment.filePath,
      name: safeFileName(attachment.name),
    };
  }

  async moveMessageToTrash(
    messageId: string
  ): Promise<MoveMailMessageToTrashOutput> {
    if (!this.accountStore.getCachedMessage(messageId)) {
      await this.getMessage(messageId);
    }

    const reference = decodeMessageId(messageId);
    const account = await this.accountStore.getAccountWithSecrets(
      reference.accountId
    );

    return this.withImapClient(account, async (client) => {
      const folders = (
        await client.list({
          statusQuery: {
            messages: true,
            unseen: true,
          },
        })
      ).map((folder) => toMailFolder(reference.accountId, folder));
      this.accountStore.upsertFolders(reference.accountId, folders);

      const trashFolder = selectTrashFolder(folders);
      if (!trashFolder) {
        throw new Error("No IMAP Trash folder was found.");
      }

      if (trashFolder.path === reference.folderPath) {
        throw new Error("Mail message is already in Trash.");
      }

      const lock = await client.getMailboxLock(reference.folderPath);
      try {
        const mailbox = getOpenedMailbox(client);
        const uidValidity = mailbox.uidValidity.toString();

        if (uidValidity !== reference.uidValidity) {
          throw new Error(
            `Mailbox UIDVALIDITY changed for ${reference.folderPath}; message must be refreshed.`
          );
        }

        const moved = await client.messageMove(
          String(reference.uid),
          trashFolder.path,
          { uid: true }
        );

        if (!moved) {
          throw new Error(`Mail message not found: ${messageId}`);
        }

        const result = this.accountStore.moveMessageToFolder(
          messageId,
          trashFolder.path
        );
        if (!result) {
          throw new Error(`Mail message cache not found: ${messageId}`);
        }

        return result;
      } finally {
        lock.release();
      }
    });
  }

  async moveMessageToInbox(
    messageId: string
  ): Promise<MoveMailMessageToInboxOutput> {
    if (!this.accountStore.getCachedMessage(messageId)) {
      await this.getMessage(messageId);
    }

    const reference = decodeMessageId(messageId);
    const account = await this.accountStore.getAccountWithSecrets(
      reference.accountId
    );

    return this.withImapClient(account, async (client) => {
      const folders = (
        await client.list({
          statusQuery: {
            messages: true,
            unseen: true,
          },
        })
      ).map((folder) => toMailFolder(reference.accountId, folder));
      this.accountStore.upsertFolders(reference.accountId, folders);

      const inboxFolder = selectDefaultFolder(folders);
      if (!inboxFolder) {
        throw new Error("No IMAP Inbox folder was found.");
      }

      if (inboxFolder.path === reference.folderPath) {
        throw new Error("Mail message is already in Inbox.");
      }

      const lock = await client.getMailboxLock(reference.folderPath);
      try {
        const mailbox = getOpenedMailbox(client);
        const uidValidity = mailbox.uidValidity.toString();

        if (uidValidity !== reference.uidValidity) {
          throw new Error(
            `Mailbox UIDVALIDITY changed for ${reference.folderPath}; message must be refreshed.`
          );
        }

        const moved = await client.messageMove(
          String(reference.uid),
          inboxFolder.path,
          { uid: true }
        );

        if (!moved) {
          throw new Error(`Mail message not found: ${messageId}`);
        }

        const result = this.accountStore.moveMessageToFolder(
          messageId,
          inboxFolder.path
        );
        if (!result) {
          throw new Error(`Mail message cache not found: ${messageId}`);
        }

        return result;
      } finally {
        lock.release();
      }
    });
  }

  async deleteMessage(messageId: string): Promise<DeleteMailMessageOutput> {
    if (!this.accountStore.getCachedMessage(messageId)) {
      await this.getMessage(messageId);
    }

    const reference = decodeMessageId(messageId);
    const account = await this.accountStore.getAccountWithSecrets(
      reference.accountId
    );

    return this.withImapClient(account, async (client) => {
      const lock = await client.getMailboxLock(reference.folderPath);
      try {
        const mailbox = getOpenedMailbox(client);
        const uidValidity = mailbox.uidValidity.toString();

        if (uidValidity !== reference.uidValidity) {
          throw new Error(
            `Mailbox UIDVALIDITY changed for ${reference.folderPath}; message must be refreshed.`
          );
        }

        const deleted = await client.messageDelete(String(reference.uid), {
          uid: true,
        });

        if (!deleted) {
          throw new Error(`Mail message not found: ${messageId}`);
        }

        const result = this.accountStore.deleteMessage(messageId);
        if (!result) {
          throw new Error(`Mail message cache not found: ${messageId}`);
        }

        return result;
      } finally {
        lock.release();
      }
    });
  }

  async markMessageRead(messageId: string): Promise<MailMessageDetail> {
    const detail =
      this.accountStore.getCachedMessage(messageId) ??
      (await this.getMessage(messageId));

    if (!detail.unread) {
      return detail;
    }

    const reference = decodeMessageId(messageId);
    const account = await this.accountStore.getAccountWithSecrets(
      reference.accountId
    );

    return this.withImapClient(account, async (client) => {
      const lock = await client.getMailboxLock(reference.folderPath);
      try {
        const mailbox = getOpenedMailbox(client);
        const uidValidity = mailbox.uidValidity.toString();

        if (uidValidity !== reference.uidValidity) {
          throw new Error(
            `Mailbox UIDVALIDITY changed for ${reference.folderPath}; message must be refreshed.`
          );
        }

        const updated = await client.messageFlagsAdd(
          String(reference.uid),
          ["\\Seen"],
          { uid: true }
        );

        if (!updated) {
          throw new Error(`Mail message not found: ${messageId}`);
        }

        const cached = this.accountStore.markMessageRead(messageId);
        if (!cached) {
          throw new Error(`Mail message cache not found: ${messageId}`);
        }

        return cached;
      } finally {
        lock.release();
      }
    });
  }

  listCachedMessages(
    input: ListCachedMailMessagesInput
  ): Promise<MailMessageSummary[]> {
    return Promise.resolve(this.accountStore.listCachedMessages(input));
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
    const auth =
      account.incomingAuth === "xoauth2"
        ? {
            accessToken: await this.getOAuthAccessToken(account),
            user: account.imap.username,
          }
        : {
            pass: this.requireImapPassword(account),
            user: account.imap.username,
          };

    return this.imapClientFactory({
      auth,
      clientInfo: DEFAULT_CLIENT_INFO,
      host: account.imap.host,
      logger: false,
      port: account.imap.port,
      proxy,
      secure: account.imap.secure,
    });
  }

  private getOAuthAccessToken(
    account: MailAccountWithSecrets
  ): Promise<string> {
    if (!account.oauth) {
      throw new Error(
        `OAuth credentials are missing for mail account ${account.emailAddress}.`
      );
    }

    return this.oauthAccessTokenFetcher({
      clientId: account.oauth.clientId,
      refreshToken: account.oauth.refreshToken,
    });
  }

  private requireImapPassword(account: MailAccountWithSecrets): string {
    if (!account.imap.password) {
      throw new Error(
        `IMAP password credential is missing for mail account ${account.emailAddress}.`
      );
    }

    return account.imap.password;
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
    if (!account.smtp?.password) {
      throw new Error(
        `SMTP is not configured for mail account ${account.emailAddress}.`
      );
    }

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
