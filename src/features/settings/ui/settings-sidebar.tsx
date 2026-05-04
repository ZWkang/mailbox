import { Link } from "@tanstack/react-router";
import { ArrowLeft, Mail, Settings as SettingsIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/tailwind";
import type { SettingsSection } from "./types";

export function SettingsSidebar({
  onSelectSection,
  selectedSection,
}: {
  onSelectSection: (section: SettingsSection) => void;
  selectedSection: SettingsSection;
}) {
  const { t } = useTranslation();

  return (
    <aside
      aria-label={t("settings.title")}
      className="flex min-h-0 flex-col border-b bg-sidebar/70 md:border-r md:border-b-0"
    >
      <div className="draglayer hidden h-14 shrink-0 group-data-[platform=darwin]/app-shell:block" />
      <div className="px-3 pt-3 pb-2 group-data-[platform=darwin]/app-shell:pt-0">
        <Button
          asChild
          className="h-9 w-full justify-start gap-2 px-2 text-muted-foreground text-xs hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
          size="sm"
          variant="ghost"
        >
          <Link
            aria-label={t("settings.backToApp")}
            title={t("settings.backToApp")}
            to="/"
          >
            <ArrowLeft className="size-3.5 text-muted-foreground" />
            <span className="min-w-0 truncate">{t("settings.backToApp")}</span>
          </Link>
        </Button>
      </div>
      <nav aria-label={t("settings.title")} className="px-3">
        <SettingsSidebarButton
          icon={<SettingsIcon className="size-4" />}
          isSelected={selectedSection === "general"}
          label={t("settings.general.title")}
          onClick={() => onSelectSection("general")}
        />
        <SettingsSidebarButton
          icon={<Mail className="size-4" />}
          isSelected={selectedSection === "mailAccounts"}
          label={t("settings.mailAccounts.title")}
          onClick={() => onSelectSection("mailAccounts")}
        />
      </nav>
    </aside>
  );
}

function SettingsSidebarButton({
  icon,
  isSelected,
  label,
  onClick,
}: {
  icon: ReactNode;
  isSelected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "mb-1 flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-left text-sidebar-foreground text-sm transition-colors",
        isSelected
          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
          : "hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span className="min-w-0 truncate font-medium">{label}</span>
    </button>
  );
}
