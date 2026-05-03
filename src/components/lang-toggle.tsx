import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { setAppLanguage } from "@/actions/language";
import { Button } from "@/components/ui/button";
import langs from "@/localization/langs";

export default function LangToggle() {
  const { i18n, t } = useTranslation();
  const currentLang = i18n.language;
  const currentLangIndex = langs.findIndex((lang) => lang.key === currentLang);
  const nextLang = langs[(currentLangIndex + 1) % langs.length] ?? langs[0];

  function onLanguageSelect() {
    setAppLanguage(nextLang.key, i18n);
  }

  return (
    <Button
      aria-label={t("preferences.switchLanguageTo", {
        language: nextLang.nativeName,
      })}
      className="text-muted-foreground hover:text-foreground"
      onClick={onLanguageSelect}
      size="icon-sm"
      title={t("preferences.switchLanguageTo", {
        language: nextLang.nativeName,
      })}
      type="button"
      variant="ghost"
    >
      <Languages />
    </Button>
  );
}
