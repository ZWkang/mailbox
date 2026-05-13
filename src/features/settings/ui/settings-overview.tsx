import { Inbox, Mail, MonitorCog } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function SettingsOverview({
  accountCount,
  onOpenMailAccounts,
}: {
  accountCount: number;
  onOpenMailAccounts: () => void;
}) {
  const { t } = useTranslation();

  return (
    <SettingsContentShell
      description={t("settings.general.description")}
      title={t("settings.general.title")}
      titleId="settings-overview-title"
    >
      <SettingsBlock title={t("settings.general.mailSection")}>
        <SettingsRow
          action={
            <Button onClick={onOpenMailAccounts} size="sm" type="button">
              {t("settings.general.manage")}
            </Button>
          }
          description={t("settings.mailAccounts.description")}
          icon={<Mail className="size-4" />}
          title={t("settings.mailAccounts.title")}
          value={t("settings.mailAccounts.accountCount", {
            count: accountCount,
          })}
        />
        <SettingsRow
          description={t("settings.general.protocolDescription")}
          icon={<Inbox className="size-4" />}
          title={t("settings.general.protocol")}
          value={t("settings.general.protocolValue")}
        />
        <SettingsRow
          description={t("settings.general.localStoreDescription")}
          icon={<MonitorCog className="size-4" />}
          title={t("settings.general.localStore")}
          value={t("settings.general.localStoreValue")}
        />
      </SettingsBlock>
    </SettingsContentShell>
  );
}

export function SettingsContentShell({
  children,
  description,
  title,
  titleId,
}: {
  children: ReactNode;
  description: string;
  title: string;
  titleId: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[56rem] px-8 pt-6 pb-16 lg:px-10">
      <header className="draglayer select-none pb-8">
        <h1 className="font-semibold text-base" id={titleId}>
          {title}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">{description}</p>
      </header>
      <div className="grid gap-8">{children}</div>
    </div>
  );
}

function SettingsBlock({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section>
      <h2 className="mb-4 font-semibold text-sm">{title}</h2>
      <div className="overflow-hidden rounded-md bg-card shadow-sm ring-1 ring-border/70">
        {children}
      </div>
    </section>
  );
}

function SettingsRow({
  action,
  description,
  icon,
  title,
  value,
}: {
  action?: ReactNode;
  description: string;
  icon: ReactNode;
  title: string;
  value?: ReactNode;
}) {
  return (
    <div className="grid min-h-20 gap-3 border-border/70 border-b px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="font-medium text-sm">{title}</h3>
          <p className="mt-1 text-muted-foreground text-xs leading-5">
            {description}
          </p>
        </div>
      </div>
      {(action || value) && (
        <div className="flex items-center justify-end gap-3 text-muted-foreground text-sm">
          {value && <span>{value}</span>}
          {action}
        </div>
      )}
    </div>
  );
}
