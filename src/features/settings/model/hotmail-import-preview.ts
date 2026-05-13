import { z } from "zod";

const emailSchema = z.email();
const LINE_SPLIT_PATTERN = /\r?\n/;

export type HotmailImportPreviewIssue =
  | "duplicate"
  | "expectedFields"
  | "invalidEmail"
  | "missingDelimiter"
  | "requiredFields";

export type HotmailImportPreviewLine =
  | {
      emailAddress: string;
      lineNumber: number;
      status: "valid";
    }
  | {
      issue: HotmailImportPreviewIssue;
      lineNumber: number;
      status: "error";
    };

export interface HotmailImportPreview {
  errorCount: number;
  lines: HotmailImportPreviewLine[];
  validCount: number;
}

export function parseHotmailImportPreview({
  delimiter,
  text,
}: {
  delimiter: string;
  text: string;
}): HotmailImportPreview {
  const seen = new Set<string>();
  const lines = text
    .split(LINE_SPLIT_PATTERN)
    .map((line, index) => ({
      line: line.trim(),
      lineNumber: index + 1,
    }))
    .filter(({ line }) => line.length > 0)
    .map<HotmailImportPreviewLine>(({ line, lineNumber }) => {
      if (!delimiter) {
        return {
          issue: "missingDelimiter",
          lineNumber,
          status: "error",
        };
      }

      const parts = line.split(delimiter).map((part) => part.trim());
      if (parts.length !== 4) {
        return {
          issue: "expectedFields",
          lineNumber,
          status: "error",
        };
      }

      const [emailAddress, password, clientId, refreshToken] = parts;
      if (!(emailAddress && password && clientId && refreshToken)) {
        return {
          issue: "requiredFields",
          lineNumber,
          status: "error",
        };
      }

      const emailResult = emailSchema.safeParse(emailAddress);
      if (!emailResult.success) {
        return {
          issue: "invalidEmail",
          lineNumber,
          status: "error",
        };
      }

      const normalizedEmail = emailResult.data.toLowerCase();
      const identity = [
        normalizedEmail,
        "outlook.office365.com",
        normalizedEmail,
      ].join("\n");
      if (seen.has(identity)) {
        return {
          issue: "duplicate",
          lineNumber,
          status: "error",
        };
      }
      seen.add(identity);

      return {
        emailAddress: emailResult.data,
        lineNumber,
        status: "valid",
      };
    });

  const validCount = lines.filter((line) => line.status === "valid").length;

  return {
    errorCount: lines.length - validCount,
    lines,
    validCount,
  };
}
