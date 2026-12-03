import { useStore } from "@nanostores/solid";
import { createPrefersDark } from "@solid-primitives/media";
import { $theme } from "@/lib/atoms/theme";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// 未対応環境・モーション低減設定では View Transition を使わず即時に切り替える
const updateWithTransition = (update: () => void) => {
  if (
    !document.startViewTransition ||
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  ) {
    update();

    return;
  }

  document.startViewTransition(update);
};

export const useTheme = () => {
  const theme = useStore($theme);

  const isSystem = () => theme() === "system";

  const prefersDark = createPrefersDark();

  const isDark = () => {
    if (theme() === "dark") return true;
    if (theme() === "light") return false;

    return prefersDark();
  };

  const toggleLightDark = () => {
    updateWithTransition(() => $theme.set(isDark() ? "light" : "dark"));
  };

  const setSystem = () => {
    updateWithTransition(() => $theme.set("system"));
  };

  return {
    theme,
    isSystem,
    isDark,
    toggleLightDark,
    setSystem,
  } as const;
};
