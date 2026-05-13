import { z } from "zod";
import type { HotmailImportCandidate } from "./mail-account-store";

const emailSchema = z.email();
const LINE_SPLIT_PATTERN = /\r?\n/;

function toDisplayName(emailAddress: string): string {
  return emailAddress.split("@")[0] || emailAddress;
}

function parseHotmailImportLine({
  delimiter,
  line,
  lineNumber,
}: {
  delimiter: string;
  line: string;
  lineNumber: number;
}): HotmailImportCandidate {
  const parts = line.split(delimiter).map((part) => part.trim());

  if (parts.length !== 4) {
    throw new Error(
      `Line ${lineNumber}: expected 4 fields: email, password, clientId, refreshToken.`
    );
  }

  const [emailAddress, password, clientId, refreshToken] = parts;

  if (!(emailAddress && password && clientId && refreshToken)) {
    throw new Error(`Line ${lineNumber}: all 4 fields are required.`);
  }

  const emailResult = emailSchema.safeParse(emailAddress);
  if (!emailResult.success) {
    throw new Error(`Line ${lineNumber}: email address is invalid.`);
  }

  return {
    clientId,
    displayName: toDisplayName(emailResult.data),
    emailAddress: emailResult.data,
    lineNumber,
    password,
    refreshToken,
  };
}

export function parseHotmailImportBatch({
  delimiter,
  text,
}: {
  delimiter: string;
  text: string;
}): HotmailImportCandidate[] {
  if (!delimiter) {
    throw new Error("Import delimiter is required.");
  }

  const candidates = text
    .split(LINE_SPLIT_PATTERN)
    .map((line, index) => ({
      line: line.trim(),
      lineNumber: index + 1,
    }))
    .filter(({ line }) => line.length > 0)
    .map(({ line, lineNumber }) =>
      parseHotmailImportLine({ delimiter, line, lineNumber })
    );

  if (candidates.length === 0) {
    throw new Error("At least one Hotmail import line is required.");
  }

  return candidates;
}
