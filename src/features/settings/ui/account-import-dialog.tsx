import { KeyRound, MailPlus } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  type HotmailImportPreviewIssue,
  parseHotmailImportPreview,
} from "../model/hotmail-import-preview";
import { FeedbackBanner } from "./feedback-banner";
import type { AccountImportDraft, FeedbackState } from "./types";

export function AccountImportDialog({
  feedback,
  importDraft,
  onImport,
  onImportDraftChange,
  onOpenChange,
  open,
}: {
  feedback: FeedbackState;
  importDraft: AccountImportDraft;
  onImport: () => void;
  onImportDraftChange: (draft: AccountImportDraft) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const busy = feedback.status === "loading";
  const preview = useMemo(
    () => parseHotmailImportPreview(importDraft),
    [importDraft]
  );
  const canImport =
    !busy &&
    importDraft.text.trim().length > 0 &&
    importDraft.delimiter.length > 0 &&
    preview.validCount > 0 &&
    preview.errorCount === 0;

  function changeOpen(nextOpen: boolean) {
    if (busy && !nextOpen) {
      return;
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog onOpenChange={changeOpen} open={open}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t("settings.mailAccounts.importDialogTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("settings.mailAccounts.importDialogDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 gap-4 overflow-y-auto px-5 pb-1">
          <div className="grid gap-2">
            <Label htmlFor="hotmail-import-delimiter">
              {t("settings.mailAccounts.importDelimiter")}
            </Label>
            <Input
              aria-invalid={importDraft.delimiter.length === 0}
              className="h-9 max-w-48 bg-background px-3 font-mono text-sm"
              id="hotmail-import-delimiter"
              onChange={(event) =>
                onImportDraftChange({
                  ...importDraft,
                  delimiter: event.currentTarget.value,
                })
              }
              value={importDraft.delimiter}
            />
          </div>
          <div className="grid min-h-0 gap-2">
            <Label htmlFor="hotmail-import-text">
              {t("settings.mailAccounts.importLines")}
            </Label>
            <Textarea
              className="min-h-64 resize-y bg-background p-3 font-mono text-xs leading-5"
              id="hotmail-import-text"
              onChange={(event) =>
                onImportDraftChange({
                  ...importDraft,
                  text: event.currentTarget.value,
                })
              }
              placeholder={t("settings.mailAccounts.importPlaceholder")}
              spellCheck={false}
              value={importDraft.text}
            />
          </div>
          <ImportPreview preview={preview} />
          <FeedbackBanner feedback={feedback} />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button disabled={busy} type="button" variant="outline">
              {t("settings.mailAccounts.cancel")}
            </Button>
          </DialogClose>
          <Button className="gap-2" disabled={!canImport} onClick={onImport}>
            <KeyRound className="size-4" />
            {busy
              ? t("settings.mailAccounts.importing")
              : t("settings.mailAccounts.importAccounts")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportPreview({
  preview,
}: {
  preview: ReturnType<typeof parseHotmailImportPreview>;
}) {
  const { t } = useTranslation();

  return (
    <section className="rounded-md bg-muted/35 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MailPlus className="size-4 text-muted-foreground" />
          <h3 className="font-medium text-xs">
            {t("settings.mailAccounts.importPreviewTitle")}
          </h3>
        </div>
        <p className="text-muted-foreground text-xs tabular-nums">
          {t("settings.mailAccounts.importPreviewSummary", {
            errorCount: preview.errorCount,
            validCount: preview.validCount,
          })}
        </p>
      </div>
      {preview.lines.length === 0 ? (
        <p className="mt-3 text-muted-foreground text-xs leading-5">
          {t("settings.mailAccounts.importPreviewEmpty")}
        </p>
      ) : (
        <div className="mt-3 max-h-40 overflow-y-auto">
          <ul className="grid gap-1">
            {preview.lines.map((line) => (
              <li
                className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-2 rounded-md bg-background/70 px-2 py-1.5 text-xs"
                key={line.lineNumber}
              >
                <span className="text-muted-foreground tabular-nums">
                  {t("settings.mailAccounts.importPreviewLine", {
                    lineNumber: line.lineNumber,
                  })}
                </span>
                {line.status === "valid" ? (
                  <span className="truncate text-foreground">
                    {line.emailAddress}
                  </span>
                ) : (
                  <span className="truncate text-destructive">
                    {t(issueLabelKey(line.issue))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function issueLabelKey(issue: HotmailImportPreviewIssue): string {
  return `settings.mailAccounts.importPreviewIssues.${issue}`;
}
