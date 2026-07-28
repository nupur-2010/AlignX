import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

const STORAGE_KEY = "alignx-theme";

export const THEMES = {
  dark: "dark",
  light: "light",
  eyeshield: "eyeshield",
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => {
    if (typeof window === "undefined") return THEMES.dark;
    return localStorage.getItem(STORAGE_KEY) || THEMES.dark;
  });

  const setTheme = (next) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const cycleTheme = () => {
    const order = [THEMES.dark, THEMES.light, THEMES.eyeshield];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("theme-dark", "theme-light", "theme-eyeshield");
    root.classList.add(`theme-${theme}`);
    root.style.colorScheme = theme === THEMES.light ? "light" : "dark";
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme, THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
};
