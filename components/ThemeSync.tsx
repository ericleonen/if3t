"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";

export const THEME_KEY = "if3t:theme";

/** Runs before hydration so the first paint is already in the right theme. */
export const themeBootScript = `try{var t=localStorage.getItem("${THEME_KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

export function ThemeSync() {
  const { settings, ready } = useStore();
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(THEME_KEY, settings.theme);
    } catch {}
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    let t: ReturnType<typeof setTimeout> | undefined;
    const apply = () => {
      const root = document.documentElement;
      const next = settings.theme === "dark" || (settings.theme === "system" && mq.matches) ? "dark" : "light";
      if (root.dataset.theme === next) return;
      root.classList.add("theme-shift");
      root.dataset.theme = next;
      clearTimeout(t);
      t = setTimeout(() => root.classList.remove("theme-shift"), 350);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      clearTimeout(t);
      mq.removeEventListener("change", apply);
    };
  }, [settings.theme, ready]);
  return null;
}
