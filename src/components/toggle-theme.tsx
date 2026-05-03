import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { setTheme } from "@/actions/theme";
import { Button } from "@/components/ui/button";
import { LOCAL_STORAGE_KEYS } from "@/constants";
import type { ThemeMode } from "@/types/theme-mode";

type BinaryThemeMode = Extract<ThemeMode, "light" | "dark">;

function getInitialTheme(): BinaryThemeMode {
  const localTheme = localStorage.getItem(LOCAL_STORAGE_KEYS.THEME);

  if (localTheme === "dark" || localTheme === "light") {
    return localTheme;
  }

  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export default function ToggleTheme() {
  const { t } = useTranslation();
  const [themeMode, setThemeMode] = useState<BinaryThemeMode>(getInitialTheme);
  const nextTheme = themeMode === "dark" ? "light" : "dark";
  const NextThemeIcon = nextTheme === "dark" ? Moon : Sun;
  const nextThemeLabel = t(
    nextTheme === "dark" ? "preferences.dark" : "preferences.light"
  );

  async function onThemeSelect() {
    await setTheme(nextTheme);
    setThemeMode(nextTheme);
  }

  return (
    <Button
      aria-label={t("preferences.switchThemeTo", { theme: nextThemeLabel })}
      className="text-muted-foreground hover:text-foreground"
      onClick={() => {
        onThemeSelect();
      }}
      size="icon-sm"
      title={t("preferences.switchThemeTo", { theme: nextThemeLabel })}
      type="button"
      variant="ghost"
    >
      <NextThemeIcon />
    </Button>
  );
}
