/** Light / Dark / Use device setting, saved in this browser like the app saves it on the phone. */
export type ThemeMode = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "kh_theme";

export function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", mode);
}

/** Runs before the page paints, so a saved theme never flashes the other colours. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
