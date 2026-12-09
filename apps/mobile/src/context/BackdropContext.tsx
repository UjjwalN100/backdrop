import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import type { Wallpaper } from "@backdrop/shared";
import {
  WALLPAPER_CATEGORIES,
  fetchCategories,
  fetchWallpapers,
} from "@backdrop/shared";

const FAVORITES_KEY = "backdrop_mobile_favorites_v1";
const SERVER_URL_KEY = "backdrop_mobile_server_url_v1";

export function getDefaultServerUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:3000`;
    }
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000";
  }
  return "http://localhost:3000";
}

interface BackdropContextValue {
  serverUrl: string;
  setServerUrl: (url: string) => Promise<void>;
  wallpapers: Wallpaper[];
  categories: string[];
  loading: boolean;
  error: string | null;
  refreshWallpapers: () => Promise<void>;
  updateWallpaperInState: (updated: Wallpaper) => void;
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
}

const BackdropContext = createContext<BackdropContextValue>({
  serverUrl: "http://localhost:3000",
  setServerUrl: async () => undefined,
  wallpapers: [],
  categories: [...WALLPAPER_CATEGORIES],
  loading: true,
  error: null,
  refreshWallpapers: async () => undefined,
  updateWallpaperInState: () => undefined,
  favoriteIds: [],
  isFavorite: () => false,
  toggleFavorite: () => undefined,
});

export function BackdropProvider({ children }: { children: React.ReactNode }) {
  const [serverUrl, setServerUrlState] = useState<string>(getDefaultServerUrl);
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<string[]>([...WALLPAPER_CATEGORIES]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(SERVER_URL_KEY),
      AsyncStorage.getItem(FAVORITES_KEY),
    ])
      .then(([savedUrl, savedFavs]) => {
        if (savedUrl) {
          setServerUrlState(savedUrl);
        }
        if (savedFavs) {
          const parsed = JSON.parse(savedFavs);
          if (Array.isArray(parsed)) {
            setFavoriteIds(parsed.filter((x) => typeof x === "string"));
          }
        }
      })
      .catch(() => undefined)
      .finally(() => setHydrated(true));
  }, []);

  const refreshWallpapers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wpData, catData] = await Promise.all([
        fetchWallpapers(serverUrl, { sort: "featured" }),
        fetchCategories(serverUrl).catch(() => null),
      ]);
      setWallpapers(wpData.wallpapers);
      if (catData && Array.isArray(catData.categories)) {
        setCategories(catData.categories);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not connect to server";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [serverUrl]);

  useEffect(() => {
    if (hydrated) {
      void refreshWallpapers();
    }
  }, [hydrated, refreshWallpapers]);

  const setServerUrl = useCallback(async (url: string) => {
    const clean = url.trim().replace(/\/+$/, "");
    setServerUrlState(clean);
    await AsyncStorage.setItem(SERVER_URL_KEY, clean).catch(() => undefined);
  }, []);

  const updateWallpaperInState = useCallback((updated: Wallpaper) => {
    setWallpapers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next)).catch(
        () => undefined
      );
      return next;
    });
  }, []);

  const isFavorite = useCallback(
    (id: string) => favoriteIds.includes(id),
    [favoriteIds]
  );

  return (
    <BackdropContext.Provider
      value={{
        serverUrl,
        setServerUrl,
        wallpapers,
        categories,
        loading,
        error,
        refreshWallpapers,
        updateWallpaperInState,
        favoriteIds,
        isFavorite,
        toggleFavorite,
      }}
    >
      {children}
    </BackdropContext.Provider>
  );
}

export function useBackdrop() {
  return useContext(BackdropContext);
}
