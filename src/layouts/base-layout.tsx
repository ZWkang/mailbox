import type React from "react";
import { useTranslation } from "react-i18next";
import DragWindowRegion from "@/components/drag-window-region";

export default function BaseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <DragWindowRegion title={t("appName")} />
      <main className="min-h-0 flex-1 p-2">{children}</main>
    </div>
  );
}
