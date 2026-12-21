export type Theme = "light" | "dark";

export const THEME_KEY = "sloptube-theme";

/**
 * Runs in <head> before the first paint so a dark theme never flashes white.
 * Kept tiny and dependency free on purpose.
 */
export const themeScript = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

let themeTransitionTimer: ReturnType<typeof setTimeout> | undefined;

export function readTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const nextIsDark = theme === "dark";
  const changesTheme = root.classList.contains("dark") !== nextIsDark;
  const reducedMotion = root.dataset.motion === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (changesTheme && !reducedMotion) {
    root.dataset.themeTransition = "true";
    if (themeTransitionTimer) clearTimeout(themeTransitionTimer);
    themeTransitionTimer = setTimeout(() => {
      delete root.dataset.themeTransition;
      themeTransitionTimer = undefined;
    }, 240);
  }
  root.classList.toggle("dark", nextIsDark);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode or storage blocked: the theme still applies for this page.
  }
}
