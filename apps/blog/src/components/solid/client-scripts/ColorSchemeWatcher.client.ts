import { createEffect } from "solid-js";
import { useTheme } from "@/hooks/solid/useTheme";

const SYSTEM_THEME_COLOR_MEDIA = {
  light: "(prefers-color-scheme: light)",
  dark: "(prefers-color-scheme: dark)",
} as const;

export const ColorSchemeWatcher = () => {
  const { isSystem, isDark } = useTheme();

  let meta: HTMLMetaElement | null | undefined;

  const syncThemeColorMetas = (forcedMode: "light" | "dark" | null) => {
    for (const themeColorMeta of document.querySelectorAll<HTMLMetaElement>(
      "meta[data-theme-color]",
    )) {
      const mode = themeColorMeta.dataset.themeColor as "light" | "dark";

      themeColorMeta.media =
        forcedMode === null
          ? SYSTEM_THEME_COLOR_MEDIA[mode]
          : mode === forcedMode
            ? "all"
            : "not all";
    }
  };

  createEffect(() => {
    if (meta === undefined) {
      meta = document.querySelector('meta[name="color-scheme"]');
    }

    if (meta) {
      if (isSystem()) {
        meta.setAttribute("content", "light dark");

        delete document.documentElement.dataset.theme;

        syncThemeColorMetas(null);
      } else {
        const mode = isDark() ? "dark" : "light";

        meta.setAttribute("content", mode);

        document.documentElement.dataset.theme = mode;

        syncThemeColorMetas(mode);
      }
    }
  });

  return null;
};
