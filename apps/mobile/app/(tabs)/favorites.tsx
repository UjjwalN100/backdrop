import React, { useMemo } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/context/ThemeContext";
import { useBackdrop } from "@/context/BackdropContext";
import { WallpaperGridCard } from "@/components/WallpaperGridCard";

export default function FavoritesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { wallpapers, favoriteIds, isFavorite, toggleFavorite } = useBackdrop();

  const favoriteWallpapers = useMemo(
    () => wallpapers.filter((w) => favoriteIds.includes(w.id)),
    [wallpapers, favoriteIds]
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.bg }]}
      edges={["top"]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Favorites</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Saved locally on your device
        </Text>
      </View>

      {favoriteWallpapers.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="heart-outline" size={44} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            No favorites yet
          </Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>
            Tap the heart icon on any wallpaper in Explore to save it here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={favoriteWallpapers}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  gridRow: {
    gap: 12,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center",
  },
});
