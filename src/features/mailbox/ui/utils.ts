import type { TFunction } from "i18next";
import type { MailFolder } from "@/ipc/mail/schemas";
import type { AddressList } from "./types";

const TRASH_FOLDER_PATHS = new Set(["deleted", "deleted items", "trash"]);

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function normalizeFolderName(value: string): string {
  return value.trim().toLowerCase();
}

function isInboxFolder(folder: MailFolder): boolean {
  return (
    folder.specialUse?.toLowerCase() === "\\inbox" ||
    normalizeFolderName(folder.path) === "inbox"
  );
}

function isTrashFolder(folder: MailFolder): boolean {
  return (
    folder.specialUse?.toLowerCase() === "\\trash" ||
    isTrashFolderPath(folder.path)
  );
}

export function isVisibleMailboxFolder(folder: MailFolder): boolean {
  return isInboxFolder(folder) || isTrashFolder(folder);
}

export function isTrashMailboxFolder(folder: MailFolder): boolean {
  return isTrashFolder(folder);
}

export function isTrashFolderPath(folderPath: string): boolean {
  return TRASH_FOLDER_PATHS.has(normalizeFolderName(folderPath));
}

export function getFolderLabel(folder: MailFolder, t: TFunction): string {
  if (isInboxFolder(folder)) {
    return t("mailbox.folders.inbox");
  }
  const specialUse = folder.specialUse?.toLowerCase();

  if (specialUse === "\\sent") {
    return t("mailbox.folders.sent");
  }
  if (specialUse === "\\drafts") {
    return t("mailbox.folders.drafts");
  }
  if (specialUse === "\\archive") {
    return t("mailbox.folders.archive");
  }
  if (isTrashFolder(folder)) {
    return t("mailbox.folders.trash");
  }

  return folder.name || folder.path;
}

export function pickDefaultFolder(
  folders: MailFolder[]
): MailFolder | undefined {
  return (
    folders.find((folder) => folder.specialUse?.toLowerCase() === "\\inbox") ??
    folders.find((folder) => folder.path.toLowerCase() === "inbox") ??
    folders[0]
  );
}

export function formatAddressList(addresses: AddressList): string {
  if (addresses.length === 0) {
    return "";
  }

  return addresses
    .map((item) => item.name || item.address)
    .filter(Boolean)
    .join(", ");
}

export function formatDate(value: string | undefined): string {
  if (!value) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}
