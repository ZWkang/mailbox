import fs from "node:fs/promises";
import path from "node:path";
import { ORPCError, os } from "@orpc/server";
import { dialog } from "electron";
import { z } from "zod";
import { isPathInsideRoot } from "@/main/host/thumbnail-paths";
import { ipcContext } from "../context";
import {
  deleteMailAccountInputSchema,
  deleteMailAccountOutputSchema,
  deleteMailMessageInputSchema,
  deleteMailMessageOutputSchema,
  downloadMailAttachmentInputSchema,
  downloadMailAttachmentOutputSchema,
  getMailMessageInputSchema,
  importHotmailAccountsInputSchema,
  listCachedMailMessagesInputSchema,
  listMailFoldersInputSchema,
  mailAccountSchema,
  mailFolderSchema,
  mailMessageDetailSchema,
  mailMessageSummarySchema,
  markMailMessageReadInputSchema,
  moveMailMessageToInboxInputSchema,
  moveMailMessageToInboxOutputSchema,
  moveMailMessageToTrashInputSchema,
  moveMailMessageToTrashOutputSchema,
  saveMailAccountInputSchema,
  searchMailMessagesInputSchema,
  sendMailMessageInputSchema,
  sendMailMessageOutputSchema,
  syncMailFolderInputSchema,
  testMailAccountConnectionInputSchema,
  testMailAccountConnectionOutputSchema,
} from "./schemas";

function getErrorField(error: unknown, field: string): string | undefined {
  if (!(error && typeof error === "object" && field in error)) {
    return undefined;
  }

  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function scrubMailProcedureMessage(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1***")
    .replace(
      /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|token|secret|password)(\s*[:=]\s*["']?)([^"',\s}]+)/gi,
      "$1$2***"
    );
}

export function toMailProcedureError(
  error: unknown
): ORPCError<string, unknown> {
  if (error instanceof ORPCError) {
    return error;
  }

  const message = error instanceof Error ? error.message : String(error);
  const response = getErrorField(error, "response");
  let detail = message;

  if (response && message === "Command failed") {
    detail = `${message}: ${response}`;
  } else if (response && message.startsWith("Invalid login:")) {
    detail = `Invalid login: ${response}`;
  } else if (response && !message.includes(response)) {
    detail = `${message}: ${response}`;
  }

  return new ORPCError("MAIL_OPERATION_FAILED", {
    cause: error,
    message: scrubMailProcedureMessage(detail),
    status: 400,
  });
}

async function runMailProcedure<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw toMailProcedureError(error);
  }
}

export const listAccounts = os
  .use(ipcContext.hostContext)
  .output(z.array(mailAccountSchema))
  .handler(({ context }) =>
    runMailProcedure(() => context.mailProtocolService.listAccounts())
  );

export const saveAccount = os
  .use(ipcContext.hostContext)
  .input(saveMailAccountInputSchema)
  .output(mailAccountSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() => context.mailProtocolService.saveAccount(input))
  );

export const importHotmailAccounts = os
  .use(ipcContext.hostContext)
  .input(importHotmailAccountsInputSchema)
  .output(z.array(mailAccountSchema))
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.importHotmailAccounts(input)
    )
  );

export const deleteAccount = os
  .use(ipcContext.hostContext)
  .input(deleteMailAccountInputSchema)
  .output(deleteMailAccountOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.deleteAccount(input.accountId)
    )
  );

export const testAccountConnection = os
  .use(ipcContext.hostContext)
  .input(testMailAccountConnectionInputSchema)
  .output(testMailAccountConnectionOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.testAccountConnection(input)
    )
  );

export const listFolders = os
  .use(ipcContext.hostContext)
  .input(listMailFoldersInputSchema)
  .output(z.array(mailFolderSchema))
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.listFolders(input.accountId)
    )
  );

export const syncFolder = os
  .use(ipcContext.hostContext)
  .input(syncMailFolderInputSchema)
  .output(z.array(mailMessageSummarySchema))
  .handler(({ context, input }) =>
    runMailProcedure(() => context.mailProtocolService.syncFolder(input))
  );

export const listCachedMessages = os
  .use(ipcContext.hostContext)
  .input(listCachedMailMessagesInputSchema)
  .output(z.array(mailMessageSummarySchema))
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.listCachedMessages(input)
    )
  );

export const getMessage = os
  .use(ipcContext.hostContext)
  .input(getMailMessageInputSchema)
  .output(mailMessageDetailSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.getMessage(input.messageId)
    )
  );

export const moveMessageToTrash = os
  .use(ipcContext.hostContext)
  .input(moveMailMessageToTrashInputSchema)
  .output(moveMailMessageToTrashOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.moveMessageToTrash(input.messageId)
    )
  );

export const moveMessageToInbox = os
  .use(ipcContext.hostContext)
  .input(moveMailMessageToInboxInputSchema)
  .output(moveMailMessageToInboxOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.moveMessageToInbox(input.messageId)
    )
  );

export const deleteMessage = os
  .use(ipcContext.hostContext)
  .input(deleteMailMessageInputSchema)
  .output(deleteMailMessageOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.deleteMessage(input.messageId)
    )
  );

export const markMessageRead = os
  .use(ipcContext.hostContext)
  .input(markMailMessageReadInputSchema)
  .output(mailMessageDetailSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.markMessageRead(input.messageId)
    )
  );

export const downloadAttachment = os
  .use(ipcContext.hostContext)
  .use(ipcContext.mainWindowContext)
  .input(downloadMailAttachmentInputSchema)
  .output(downloadMailAttachmentOutputSchema)
  .handler(async ({ context, input }) =>
    runMailProcedure(async () => {
      const attachment =
        await context.mailProtocolService.getAttachmentDownload(input);

      if (!isPathInsideRoot(attachment.filePath, context.attachmentRoot)) {
        throw new Error(
          "Mail attachment file is outside the attachment cache."
        );
      }

      const result = await dialog.showSaveDialog(context.window, {
        defaultPath: attachment.name,
        properties: ["createDirectory", "showOverwriteConfirmation"],
      });

      if (result.canceled || !result.filePath) {
        return { status: "cancelled" };
      }

      await fs.mkdir(path.dirname(result.filePath), { recursive: true });
      await fs.copyFile(attachment.filePath, result.filePath);

      return {
        filePath: result.filePath,
        status: "saved",
      };
    })
  );

export const searchMessages = os
  .use(ipcContext.hostContext)
  .input(searchMailMessagesInputSchema)
  .output(z.array(mailMessageSummarySchema))
  .handler(({ context, input }) =>
    runMailProcedure(() =>
      context.mailProtocolService.searchMessages(input.query, input.limit)
    )
  );

export const sendMessage = os
  .use(ipcContext.hostContext)
  .input(sendMailMessageInputSchema)
  .output(sendMailMessageOutputSchema)
  .handler(({ context, input }) =>
    runMailProcedure(() => context.mailProtocolService.sendMessage(input))
  );
