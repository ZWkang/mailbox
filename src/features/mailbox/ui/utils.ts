import type { TFunction } from "i18next";
import type { MailFolder } from "@/ipc/mail/schemas";
import type { AddressList } from "./types";

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function getFolderLabel(folder: MailFolder, t: TFunction): string {
  const specialUse = folder.specialUse?.toLowerCase();

  if (specialUse === "\\inbox" || folder.path.toLowerCase() === "inbox") {
    return t("mailbox.folders.inbox");
  }
  if (specialUse === "\\sent") {
    return t("mailbox.folders.sent");
  }
  if (specialUse === "\\drafts") {
    return t("mailbox.folders.drafts");
  }
  if (specialUse === "\\archive") {
    return t("mailbox.folders.archive");
  }
  if (specialUse === "\\trash") {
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
