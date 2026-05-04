import { Link } from "@tanstack/react-router";
import { Edit3, Inbox, Settings as SettingsIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import LangToggle from "@/components/lang-toggle";
import ToggleTheme from "@/components/toggle-theme";
import { Button } from "@/components/ui/button";
import type { MailAccount, MailFolder } from "@/ipc/mail/schemas";
import { cn } from "@/utils/tailwind";
import type { LoadState } from "./types";
import { getFolderLabel } from "./utils";

export function MailboxSidebar({
  accounts,
  folders,
  foldersState,
  onCompose,
  onSelectAccount,
  onSelectFolder,
  selectedAccountId,
  selectedFolderPath,
}: {
  accounts: MailAccount[];
  folders: MailFolder[];
  foldersState: LoadState<MailFolder[]>;
  onCompose: () => void;
  onSelectAccount: (accountId: string) => void;
  onSelectFolder: (folderPath: string) => void;
  selectedAccountId?: string;
  selectedFolderPath?: string;
}) {
  const { t } = useTranslation();

  return (
    <aside className="hidden min-h-0 border-r bg-sidebar/80 md:flex md:flex-col">
      <div className="draglayer border-b px-3 py-1">
        <div className="flex h-8 items-center justify-between gap-2 group-data-[platform=darwin]/app-shell:pl-[76px]">
          <h1 className="truncate font-semibold text-sm">
            {t("mailbox.title")}
          </h1>
          <div className="no-drag flex items-center gap-1">
            <LangToggle />
            <ToggleTheme />
          </div>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
        <Button className="mb-3 w-full justify-start gap-2" onClick={onCompose}>
          <Edit3 className="size-4" />
          {t("mailbox.compose")}
        </Button>
        <SidebarSection title={t("mailbox.sections.accounts")}>
          {accounts.map((account) => (
            <button
              className={cn(
                "flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                selectedAccountId === account.id
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/70"
              )}
              key={account.id}
              onClick={() => onSelectAccount(account.id)}
              type="button"
            >
              <span className="size-2 shrink-0 rounded-full bg-success" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-xs">
                  {account.displayName}
                </span>
                <span className="block truncate text-[0.68rem] text-muted-foreground">
                  {account.emailAddress}
                </span>
              </span>
            </button>
          ))}
        </SidebarSection>
        <SidebarSection title={t("mailbox.sections.folders")}>
          {foldersState.status === "loading" && (
            <SidebarStatus label={t("mailbox.loadingFolders")} />
          )}
          {foldersState.status === "error" && (
            <SidebarStatus destructive label={foldersState.error} />
          )}
          {foldersState.status === "success" &&
            folders.map((folder) => (
              <FolderButton
                folder={folder}
                isSelected={selectedFolderPath === folder.path}
                key={folder.path}
                onSelect={() => onSelectFolder(folder.path)}
              />
            ))}
        </SidebarSection>
      </div>
      <div className="border-t p-3">
        <Button
          asChild
          className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
          size="sm"
          variant="ghost"
        >
          <Link
            aria-label={t("settings.title")}
            title={t("settings.title")}
            to="/settings"
          >
            <SettingsIcon className="size-4 text-muted-foreground" />
            {t("settings.title")}
          </Link>
        </Button>
      </div>
    </aside>
  );
}

function SidebarSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="mb-4">
      <h2 className="mb-1 px-2 font-medium text-[0.68rem] text-muted-foreground uppercase tracking-normal">
        {title}
      </h2>
      <div className="space-y-1">{children}</div>
    </section>
  );
}

function SidebarStatus({
  destructive,
  label,
}: {
  destructive?: boolean;
  label: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md px-2 py-2 text-xs",
        destructive ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {label}
    </div>
  );
}

function FolderButton({
  folder,
  isSelected,
  onSelect,
}: {
  folder: MailFolder;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const label = getFolderLabel(folder, t);

  return (
    <button
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/70"
      )}
      onClick={onSelect}
      type="button"
    >
      <Inbox className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {folder.unreadCount > 0 && (
        <span className="text-muted-foreground tabular-nums">
          {folder.unreadCount}
        </span>
      )}
    </button>
  );
}
