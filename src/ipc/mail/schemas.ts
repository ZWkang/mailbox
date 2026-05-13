import { z } from "zod";

export const mailProviderSchema = z.enum(["custom", "hotmail"]);

export const mailIncomingAuthSchema = z.enum(["password", "xoauth2"]);

export const mailConnectionSettingsSchema = z.object({
  host: z.string().min(1),
  port: z.number().int().min(1),
  secure: z.boolean(),
  username: z.string().min(1),
});

export const mailConnectionInputSchema = mailConnectionSettingsSchema.extend({
  password: z.string().min(1).optional(),
});

export const mailAccountSchema = z.object({
  displayName: z.string(),
  emailAddress: z.email(),
  hasOAuthRefreshCredential: z.boolean(),
  hasPasswordCredential: z.boolean(),
  id: z.string(),
  incomingAuth: mailIncomingAuthSchema,
  imap: mailConnectionSettingsSchema,
  provider: mailProviderSchema,
  smtp: mailConnectionSettingsSchema.optional(),
});

export const saveMailAccountInputSchema = z.object({
  displayName: z.string().min(1),
  emailAddress: z.email(),
  id: z.string().optional(),
  incomingAuth: mailIncomingAuthSchema.optional(),
  imap: mailConnectionInputSchema,
  provider: mailProviderSchema.optional(),
  smtp: mailConnectionInputSchema.optional(),
});

export const importHotmailAccountsInputSchema = z.object({
  delimiter: z.string().min(1),
  text: z.string().min(1),
});

export const deleteMailAccountInputSchema = z.object({
  accountId: z.string().min(1),
});

export const deleteMailAccountOutputSchema = z.object({
  deleted: z.boolean(),
});

export const testMailAccountConnectionInputSchema = saveMailAccountInputSchema;

export const testMailAccountConnectionOutputSchema = z.object({
  imap: z.object({
    status: z.literal("connected"),
  }),
});

export const listMailFoldersInputSchema = z.object({
  accountId: z.string().min(1),
});

export const mailFolderSchema = z.object({
  accountId: z.string(),
  hasSynced: z.boolean(),
  name: z.string(),
  path: z.string(),
  specialUse: z.string().optional(),
  totalCount: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
});

export const syncMailFolderInputSchema = z.object({
  accountId: z.string().min(1),
  folderPath: z.string().min(1),
  limit: z.number().int().min(1),
});

export const listCachedMailMessagesInputSchema = syncMailFolderInputSchema;

export const searchMailMessagesInputSchema = z.object({
  limit: z.number().int().min(1),
  query: z.string().min(1),
});

export const mailAddressSchema = z.object({
  address: z.string().optional(),
  name: z.string().optional(),
});

export const mailAttachmentSchema = z.object({
  contentDisposition: z.string().optional(),
  contentId: z.string().optional(),
  contentType: z.string().optional(),
  filePath: z.string().optional(),
  id: z.string(),
  name: z.string().optional(),
  related: z.boolean().optional(),
  size: z.number().int().nonnegative(),
});

export const mailMessageSummarySchema = z.object({
  accountDisplayName: z.string().optional(),
  accountId: z.string(),
  attachments: z.array(mailAttachmentSchema),
  date: z.string().optional(),
  flags: z.array(z.string()),
  folderName: z.string().optional(),
  folderPath: z.string(),
  from: z.array(mailAddressSchema),
  hasAttachments: z.boolean(),
  id: z.string(),
  preview: z.string(),
  starred: z.boolean(),
  subject: z.string(),
  to: z.array(mailAddressSchema),
  uid: z.number().int().positive(),
  uidValidity: z.string(),
  unread: z.boolean(),
});

export const mailMessageDetailSchema = mailMessageSummarySchema.extend({
  bodyHtml: z.string().optional(),
  bodyText: z.string(),
});

export const getMailMessageInputSchema = z.object({
  messageId: z.string().min(1),
});

export const deleteMailMessageInputSchema = getMailMessageInputSchema;

export const deleteMailMessageOutputSchema = z.object({
  accountId: z.string().min(1),
  messageId: z.string().min(1),
  sourceFolderPath: z.string().min(1),
  wasUnread: z.boolean(),
});

export const markMailMessageReadInputSchema = getMailMessageInputSchema;

export const moveMailMessageToTrashInputSchema = getMailMessageInputSchema;

export const moveMailMessageToTrashOutputSchema =
  deleteMailMessageOutputSchema.extend({
    destinationFolderPath: z.string().min(1),
  });

export const moveMailMessageToInboxInputSchema = getMailMessageInputSchema;

export const moveMailMessageToInboxOutputSchema =
  moveMailMessageToTrashOutputSchema;

export const downloadMailAttachmentInputSchema = z.object({
  attachmentId: z.string().min(1),
  messageId: z.string().min(1),
});

export const downloadMailAttachmentOutputSchema = z.discriminatedUnion(
  "status",
  [
    z.object({
      status: z.literal("cancelled"),
    }),
    z.object({
      filePath: z.string().min(1),
      status: z.literal("saved"),
    }),
  ]
);

export const sendMailMessageInputSchema = z.object({
  accountId: z.string().min(1),
  body: z.string().min(1),
  subject: z.string().min(1),
  to: z.string().min(1),
});

export const sendMailAppendResultSchema = z.discriminatedUnion("status", [
  z.object({
    folderPath: z.string(),
    status: z.literal("appended"),
    uid: z.number().int().positive().optional(),
    uidValidity: z.string().optional(),
  }),
  z.object({
    error: z.string(),
    status: z.literal("failed"),
  }),
  z.object({
    reason: z.string(),
    status: z.literal("skipped"),
  }),
]);

export const sendMailMessageOutputSchema = z.object({
  accepted: z.array(z.string()),
  append: sendMailAppendResultSchema,
  messageId: z.string(),
  rejected: z.array(z.string()),
  response: z.string(),
});

export type DeleteMailAccountInput = z.infer<
  typeof deleteMailAccountInputSchema
>;
export type DeleteMailAccountOutput = z.infer<
  typeof deleteMailAccountOutputSchema
>;
export type DeleteMailMessageInput = z.infer<
  typeof deleteMailMessageInputSchema
>;
export type DeleteMailMessageOutput = z.infer<
  typeof deleteMailMessageOutputSchema
>;
export type DownloadMailAttachmentInput = z.infer<
  typeof downloadMailAttachmentInputSchema
>;
export type DownloadMailAttachmentOutput = z.infer<
  typeof downloadMailAttachmentOutputSchema
>;
export type ImportHotmailAccountsInput = z.infer<
  typeof importHotmailAccountsInputSchema
>;
export type ListCachedMailMessagesInput = z.infer<
  typeof listCachedMailMessagesInputSchema
>;
export type ListMailFoldersInput = z.infer<typeof listMailFoldersInputSchema>;
export type MailAccount = z.infer<typeof mailAccountSchema>;
export type MailAddress = z.infer<typeof mailAddressSchema>;
export type MailAttachment = z.infer<typeof mailAttachmentSchema>;
export type MailConnectionInput = z.infer<typeof mailConnectionInputSchema>;
export type MailConnectionSettings = z.infer<
  typeof mailConnectionSettingsSchema
>;
export type MailFolder = z.infer<typeof mailFolderSchema>;
export type MailIncomingAuth = z.infer<typeof mailIncomingAuthSchema>;
export type MailMessageDetail = z.infer<typeof mailMessageDetailSchema>;
export type MailMessageSummary = z.infer<typeof mailMessageSummarySchema>;
export type MarkMailMessageReadInput = z.infer<
  typeof markMailMessageReadInputSchema
>;
export type MailProvider = z.infer<typeof mailProviderSchema>;
export type MoveMailMessageToTrashInput = z.infer<
  typeof moveMailMessageToTrashInputSchema
>;
export type MoveMailMessageToTrashOutput = z.infer<
  typeof moveMailMessageToTrashOutputSchema
>;
export type MoveMailMessageToInboxInput = z.infer<
  typeof moveMailMessageToInboxInputSchema
>;
export type MoveMailMessageToInboxOutput = z.infer<
  typeof moveMailMessageToInboxOutputSchema
>;
export type SaveMailAccountInput = z.infer<typeof saveMailAccountInputSchema>;
export type SearchMailMessagesInput = z.infer<
  typeof searchMailMessagesInputSchema
>;
export type SendMailMessageInput = z.infer<typeof sendMailMessageInputSchema>;
export type SendMailMessageOutput = z.infer<typeof sendMailMessageOutputSchema>;
export type SyncMailFolderInput = z.infer<typeof syncMailFolderInputSchema>;
export type TestMailAccountConnectionInput = z.infer<
  typeof testMailAccountConnectionInputSchema
>;
export type TestMailAccountConnectionOutput = z.infer<
  typeof testMailAccountConnectionOutputSchema
>;
