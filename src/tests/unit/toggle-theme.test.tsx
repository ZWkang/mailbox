import { render } from "@testing-library/react";
import i18n from "i18next";
import { beforeEach, expect, test } from "vitest";
import ToggleTheme from "@/components/toggle-theme";
import { LOCAL_STORAGE_KEYS } from "@/constants";
import "@/localization/i18n";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

test("renders a theme icon button", async () => {
  await i18n.changeLanguage("zh-CN");
  const { getByRole } = render(<ToggleTheme />);

  expect(getByRole("button", { name: "切换为深色模式" })).toBeInTheDocument();
});

test("shows the moon icon when the next mode is dark", async () => {
  await i18n.changeLanguage("zh-CN");
  const { getByRole } = render(<ToggleTheme />);
  const darkButton = getByRole("button", { name: "切换为深色模式" });

  expect(darkButton.querySelector("svg")).toBeInTheDocument();
  expect(darkButton.querySelector("svg")?.classList).toContain("lucide-moon");
});

test("uses stored dark theme and offers light mode", async () => {
  await i18n.changeLanguage("zh-CN");
  localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, "dark");
  const { getByRole } = render(<ToggleTheme />);
  const lightButton = getByRole("button", { name: "切换为浅色模式" });

  expect(lightButton.querySelector("svg")?.classList).toContain("lucide-sun");
});
