import type {
  DeleteMailAccountInput,
  DeleteMailAccountOutput,
  ListMailFoldersInput,
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  SaveMailAccountInput,
  SearchMailMessagesInput,
  SendMailMessageInput,
  SendMailMessageOutput,
  SyncMailFolderInput,
  TestMailAccountConnectionInput,
  TestMailAccountConnectionOutput,
} from "@/ipc/mail/schemas";
import { ipc } from "@/ipc/manager";

export function listMailAccounts(): Promise<MailAccount[]> {
  return ipc.client.mail.listAccounts();
}

export function saveMailAccount(
  input: SaveMailAccountInput
): Promise<MailAccount> {
  return ipc.client.mail.saveAccount(input);
}

export function deleteMailAccount(
  input: DeleteMailAccountInput
): Promise<DeleteMailAccountOutput> {
  return ipc.client.mail.deleteAccount(input);
}

export function testMailAccountConnection(
  input: TestMailAccountConnectionInput
): Promise<TestMailAccountConnectionOutput> {
  return ipc.client.mail.testAccountConnection(input);
}

export function listMailFolders(
  input: ListMailFoldersInput
): Promise<MailFolder[]> {
  return ipc.client.mail.listFolders(input);
}

export function syncMailFolder(
  input: SyncMailFolderInput
): Promise<MailMessageSummary[]> {
  return ipc.client.mail.syncFolder(input);
}

export function getMailMessage(messageId: string): Promise<MailMessageDetail> {
  return ipc.client.mail.getMessage({ messageId });
}

export function searchMailMessages(
  input: SearchMailMessagesInput
): Promise<MailMessageSummary[]> {
  return ipc.client.mail.searchMessages(input);
}

export function sendMailMessage(
  input: SendMailMessageInput
): Promise<SendMailMessageOutput> {
  return ipc.client.mail.sendMessage(input);
}
