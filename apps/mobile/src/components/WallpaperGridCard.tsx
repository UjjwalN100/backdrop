import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import type { Wallpaper } from "@backdrop/shared";
import { formatOrientationLabel, resolveImageUrl } from "@backdrop/shared";
import { useAppTheme } from "@/context/ThemeContext";
import { useBackdrop } from "@/context/BackdropContext";

interface WallpaperGridCardProps {
  wallpaper: Wallpaper;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
}

export function WallpaperGridCard({
  wallpaper,
  favorite,
  onPress,
  onToggleFavorite,
}: WallpaperGridCardProps) {
  const { colors } = useAppTheme();
  const { serverUrl } = useBackdrop();
  const fullUri = resolveImageUrl(
    serverUrl,
    wallpaper.thumbnailUrl || wallpaper.imageUrl
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <Image
        source={{ uri: fullUri }}
        style={styles.image}
        contentFit="cover"
        transition={250}
      />

      <View style={styles.topRow}>
        <View style={styles.badge}>
          <Ionicons
            name={
              wallpaper.orientation === "portrait"
                ? "phone-portrait-outline"
                : "desktop-outline"
            }
            size={11}
            color="#FFFFFF"
          />
          <Text style={styles.badgeText}>
            {formatOrientationLabel(wallpaper.orientation)}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          hitSlop={8}
          style={styles.heartButton}
        >
          <Ionicons
            name={favorite ? "heart" : "heart-outline"}
            size={17}
            color={favorite ? "#FB7185" : "#FFFFFF"}
          />
        </Pressable>
      </View>

      <View style={styles.bottomOverlay}>
        <Text style={styles.title} numberOfLines={1}>
          {wallpaper.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {wallpaper.category}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 0.68,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  topRow: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.52)",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  heartButton: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  subtitle: {
    color: "#E4E4E7",
    fontSize: 11,
    marginTop: 1,
  },
});
