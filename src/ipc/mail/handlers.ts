import { os } from "@orpc/server";
import { z } from "zod";
import { ipcContext } from "../context";
import {
  deleteMailAccountInputSchema,
  deleteMailAccountOutputSchema,
  getMailMessageInputSchema,
  listMailFoldersInputSchema,
  mailAccountSchema,
  mailFolderSchema,
  mailMessageDetailSchema,
  mailMessageSummarySchema,
  saveMailAccountInputSchema,
  searchMailMessagesInputSchema,
  sendMailMessageInputSchema,
  sendMailMessageOutputSchema,
  syncMailFolderInputSchema,
  testMailAccountConnectionInputSchema,
  testMailAccountConnectionOutputSchema,
} from "./schemas";

export const listAccounts = os
  .use(ipcContext.hostContext)
  .output(z.array(mailAccountSchema))
  .handler(({ context }) => context.mailProtocolService.listAccounts());

export const saveAccount = os
  .use(ipcContext.hostContext)
  .input(saveMailAccountInputSchema)
  .output(mailAccountSchema)
  .handler(({ context, input }) =>
    context.mailProtocolService.saveAccount(input)
  );

export const deleteAccount = os
  .use(ipcContext.hostContext)
  .input(deleteMailAccountInputSchema)
  .output(deleteMailAccountOutputSchema)
  .handler(({ context, input }) =>
    context.mailProtocolService.deleteAccount(input.accountId)
  );

export const testAccountConnection = os
  .use(ipcContext.hostContext)
  .input(testMailAccountConnectionInputSchema)
  .output(testMailAccountConnectionOutputSchema)
  .handler(({ context, input }) =>
    context.mailProtocolService.testAccountConnection(input)
  );

export const listFolders = os
  .use(ipcContext.hostContext)
  .input(listMailFoldersInputSchema)
  .output(z.array(mailFolderSchema))
  .handler(({ context, input }) =>
    context.mailProtocolService.listFolders(input.accountId)
  );

export const syncFolder = os
  .use(ipcContext.hostContext)
  .input(syncMailFolderInputSchema)
  .output(z.array(mailMessageSummarySchema))
  .handler(({ context, input }) =>
    context.mailProtocolService.syncFolder(input)
  );

export const getMessage = os
  .use(ipcContext.hostContext)
  .input(getMailMessageInputSchema)
  .output(mailMessageDetailSchema)
  .handler(({ context, input }) =>
    context.mailProtocolService.getMessage(input.messageId)
  );

export const searchMessages = os
  .use(ipcContext.hostContext)
  .input(searchMailMessagesInputSchema)
  .output(z.array(mailMessageSummarySchema))
  .handler(({ context, input }) =>
    context.mailProtocolService.searchMessages(input.query, input.limit)
  );

export const sendMessage = os
  .use(ipcContext.hostContext)
  .input(sendMailMessageInputSchema)
  .output(sendMailMessageOutputSchema)
  .handler(({ context, input }) =>
    context.mailProtocolService.sendMessage(input)
  );
