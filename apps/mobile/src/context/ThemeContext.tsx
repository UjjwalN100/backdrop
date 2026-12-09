import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark";

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  surface: string;
  card: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentSoft: string;
  danger: string;
}

const LIGHT_PALETTE: ThemePalette = {
  mode: "light",
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  card: "#F1F5F9",
  text: "#0F172A",
  textMuted: "#64748B",
  border: "rgba(15, 23, 42, 0.08)",
  accent: "#4F46E5",
  accentSoft: "rgba(79, 70, 229, 0.12)",
  danger: "#E11D48",
};

const DARK_PALETTE: ThemePalette = {
  mode: "dark",
  bg: "#09090B",
  surface: "#121217",
  card: "#18181F",
  text: "#F4F4F5",
  textMuted: "#A1A1AA",
  border: "rgba(255, 255, 255, 0.1)",
  accent: "#6366F1",
  accentSoft: "rgba(99, 102, 241, 0.18)",
  danger: "#FB7185",
};

interface ThemeContextValue {
  theme: ThemeMode;
  colors: ThemePalette;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const THEME_STORAGE_KEY = "backdrop_mobile_theme";

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  colors: DARK_PALETTE,
  toggleTheme: () => undefined,
  setTheme: () => undefined,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [theme, setThemeState] = useState<ThemeMode>(
    systemScheme === "light" ? "light" : "dark"
  );

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (stored === "light" || stored === "dark") {
          setThemeState(stored);
        }
      })
      .catch(() => undefined);
  }, []);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => undefined);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const colors = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <ThemeContext.Provider value={{ theme, colors, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
