import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  Mail,
  RefreshCw,
  Settings as SettingsIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function MailboxLoading({ title }: { title: string }) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center bg-background">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <RefreshCw className="size-4 animate-spin" />
        <span>{title}</span>
      </div>
    </section>
  );
}

export function MailboxFailure({
  message,
  title,
}: {
  message: string;
  title: string;
}) {
  return (
    <section className="flex h-full min-h-0 items-center justify-center bg-background px-6">
      <div className="max-w-md rounded-md bg-card p-4 shadow-sm ring-1 ring-border/70">
        <div className="flex items-center gap-2 font-medium text-sm">
          <AlertCircle className="size-4 text-destructive" />
          <span>{title}</span>
        </div>
        <p className="mt-2 text-muted-foreground text-sm">{message}</p>
      </div>
    </section>
  );
}

export function MailboxEmptyState() {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("mailbox.title")}
      className="flex h-full min-h-0 items-center justify-center bg-background px-6"
    >
      <div className="max-w-md rounded-md bg-card p-5 text-center shadow-sm ring-1 ring-border/70">
        <div className="mx-auto flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Mail className="size-5" />
        </div>
        <h1 className="mt-3 font-semibold text-base">
          {t("mailbox.emptyAccountsTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          {t("mailbox.emptyAccountsDescription")}
        </p>
        <Button asChild className="mt-4 gap-2" size="sm">
          <Link to="/settings">
            <SettingsIcon className="size-4" />
            {t("mailbox.openAccountSettings")}
          </Link>
        </Button>
      </div>
    </section>
  );
}
