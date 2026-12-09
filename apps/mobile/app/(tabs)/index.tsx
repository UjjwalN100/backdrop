import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type {
  WallpaperCategory,
  WallpaperOrientation,
  WallpaperSort,
} from "@backdrop/shared";
import { useAppTheme } from "@/context/ThemeContext";
import { useBackdrop } from "@/context/BackdropContext";
import { WallpaperGridCard } from "@/components/WallpaperGridCard";

export default function ExploreScreen() {
  const router = useRouter();
  const { theme, colors, toggleTheme } = useAppTheme();
  const {
    wallpapers,
    categories,
    loading,
    error,
    refreshWallpapers,
    isFavorite,
    toggleFavorite,
  } = useBackdrop();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<WallpaperCategory | "All">("All");
  const [orientation, setOrientation] = useState<WallpaperOrientation | "all">(
    "all"
  );
  const [sort, setSort] = useState<WallpaperSort>("featured");

  const filterCategories = useMemo(
    () => ["All", ...categories],
    [categories]
  );

  const filtered = useMemo(() => {
    let list = [...wallpapers];

    if (category !== "All") {
      const target = category.toLowerCase();
      list = list.filter((w) => w.category.toLowerCase() === target);
    }
    if (orientation !== "all") {
      list = list.filter((w) => w.orientation === orientation);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (w) =>
          w.title.toLowerCase().includes(q) ||
          w.category.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sort === "featured") {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sort === "trending") {
        return b.downloads - a.downloads;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return list;
  }, [wallpapers, category, orientation, search, sort]);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.bg }]}
      edges={["top"]}
    >
      {/* Top Bar */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>
            Backdrop
          </Text>
          <Text style={[styles.brandSub, { color: colors.textMuted }]}>
            Curated Wallpapers
          </Text>
        </View>
        <Pressable
          onPress={toggleTheme}
          style={[
            styles.themeBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={theme === "dark" ? "sunny-outline" : "moon-outline"}
            size={19}
            color={theme === "dark" ? "#FBBF24" : colors.accent}
          />
        </Pressable>
      </View>

      {/* Search */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search wallpapers..."
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Sort & Orientation */}
      <View style={styles.filterRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillScroll}
        >
          {(
            [
              { id: "featured", label: "Featured" },
              { id: "trending", label: "Trending" },
              { id: "latest", label: "Latest" },
            ] as const
          ).map((item) => {
            const active = sort === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSort(item.id)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.text : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? colors.bg : colors.text },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}

          <View style={styles.divider} />

          {(
            [
              { id: "all", label: "All" },
              { id: "portrait", label: "Mobile" },
              { id: "landscape", label: "Desktop" },
            ] as const
          ).map((item) => {
            const active = orientation === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setOrientation(item.id)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active
                      ? colors.accentSoft
                      : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? colors.accent : colors.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Categories */}
      <View style={styles.catRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillScroll}
        >
          {filterCategories.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? "#FFFFFF" : colors.textMuted },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      {loading && wallpapers.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.stateText, { color: colors.textMuted }]}>
            Loading wallpapers...
          </Text>
        </View>
      ) : error && wallpapers.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={38} color={colors.textMuted} />
          <Text style={[styles.stateTitle, { color: colors.text }]}>
            Unable to reach Backdrop server
          </Text>
          <Text style={[styles.stateText, { color: colors.textMuted }]}>
            {error}. Update the Server URL in Settings if running on a physical device.
          </Text>
          <Pressable
            onPress={() => void refreshWallpapers()}
            style={[styles.retryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => void refreshWallpapers()}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Text style={[styles.stateTitle, { color: colors.text }]}>
                No wallpapers found
              </Text>
              <Text style={[styles.stateText, { color: colors.textMuted }]}>
                Try clearing your search or category filter.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <WallpaperGridCard
              wallpaper={item}
              favorite={isFavorite(item.id)}
              onPress={() => router.push(`/wallpaper/${item.id}`)}
              onToggleFavorite={() => toggleFavorite(item.id)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 12,
    marginTop: 1,
  },
  themeBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  filterRow: {
    marginTop: 12,
  },
  catRow: {
    marginTop: 8,
    marginBottom: 8,
  },
  pillScroll: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: "center",
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
  },
  divider: {
    width: 1,
    height: 18,
    backgroundColor: "rgba(128,128,128,0.25)",
    marginHorizontal: 2,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 12,
  },
  gridRow: {
    gap: 12,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 8,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  stateText: {
    fontSize: 13,
    textAlign: "center",
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  retryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
