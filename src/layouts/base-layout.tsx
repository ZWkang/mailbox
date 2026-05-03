import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getPlatform } from "@/actions/app";
import DragWindowRegion from "@/components/drag-window-region";

export default function BaseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const [platform, setPlatform] = useState(() =>
    navigator.platform.toLowerCase().includes("mac") ? "darwin" : null
  );

  useEffect(() => {
    let active = true;

    getPlatform()
      .then((value) => {
        if (!active) {
          return;
        }

        setPlatform(value);
      })
      .catch((error) => {
        console.error("Failed to detect platform", error);
      });

    return () => {
      active = false;
    };
  }, []);

  const isMacOS = platform === "darwin";

  return (
    <div
      className="group/app-shell flex h-screen flex-col overflow-hidden"
      data-platform={platform ?? undefined}
    >
      {!isMacOS && <DragWindowRegion title={t("appName")} />}
      <main className="min-h-0 flex-1 overflow-hidden bg-background">
        {children}
      </main>
    </div>
  );
}
