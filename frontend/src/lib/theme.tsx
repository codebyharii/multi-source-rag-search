"use client";

import { createContext, useContext, useEffect } from "react";

type Theme = "light";
const Ctx = createContext<{ theme: Theme; toggle: () => void }>({
  theme: "light",
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem("rag-theme", "light");
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <Ctx.Provider value={{ theme: "light", toggle: () => {} }}>
      {children}
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);

/** Light-mode-only build: ensure dark class is never applied. */
export const themeInitScript = `try{document.documentElement.classList.remove("dark");localStorage.setItem("rag-theme","light")}catch(e){}`;
