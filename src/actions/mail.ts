import type {
  DeleteMailAccountInput,
  DeleteMailAccountOutput,
  DeleteMailMessageInput,
  DeleteMailMessageOutput,
  DownloadMailAttachmentInput,
  DownloadMailAttachmentOutput,
  ImportHotmailAccountsInput,
  ListCachedMailMessagesInput,
  ListMailFoldersInput,
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageSummary,
  MarkMailMessageReadInput,
  MoveMailMessageToInboxInput,
  MoveMailMessageToInboxOutput,
  MoveMailMessageToTrashInput,
  MoveMailMessageToTrashOutput,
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

export function importHotmailAccounts(
  input: ImportHotmailAccountsInput
): Promise<MailAccount[]> {
  return ipc.client.mail.importHotmailAccounts(input);
}

export function deleteMailAccount(
  input: DeleteMailAccountInput
): Promise<DeleteMailAccountOutput> {
  return ipc.client.mail.deleteAccount(input);
}

export function deleteMailMessage(
  input: DeleteMailMessageInput
): Promise<DeleteMailMessageOutput> {
  return ipc.client.mail.deleteMessage(input);
}

export function downloadMailAttachment(
  input: DownloadMailAttachmentInput
): Promise<DownloadMailAttachmentOutput> {
  return ipc.client.mail.downloadAttachment(input);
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

export function listCachedMailMessages(
  input: ListCachedMailMessagesInput
): Promise<MailMessageSummary[]> {
  return ipc.client.mail.listCachedMessages(input);
}

export function syncMailFolder(
  input: SyncMailFolderInput
): Promise<MailMessageSummary[]> {
  return ipc.client.mail.syncFolder(input);
}

export function getMailMessage(messageId: string): Promise<MailMessageDetail> {
  return ipc.client.mail.getMessage({ messageId });
}

export function markMailMessageRead(
  input: MarkMailMessageReadInput
): Promise<MailMessageDetail> {
  return ipc.client.mail.markMessageRead(input);
}

export function moveMailMessageToTrash(
  input: MoveMailMessageToTrashInput
): Promise<MoveMailMessageToTrashOutput> {
  return ipc.client.mail.moveMessageToTrash(input);
}

export function moveMailMessageToInbox(
  input: MoveMailMessageToInboxInput
): Promise<MoveMailMessageToInboxOutput> {
  return ipc.client.mail.moveMessageToInbox(input);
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
