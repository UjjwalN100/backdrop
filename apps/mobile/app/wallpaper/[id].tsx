import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { Ionicons } from "@expo/vector-icons";
import {
  formatOrientationLabel,
  formatResolution,
  recordWallpaperDownload,
  resolveImageUrl,
} from "@backdrop/shared";
import { useAppTheme } from "@/context/ThemeContext";
import { useBackdrop } from "@/context/BackdropContext";

export default function WallpaperDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const {
    wallpapers,
    serverUrl,
    isFavorite,
    toggleFavorite,
    updateWallpaperInState,
  } = useBackdrop();

  const [saving, setSaving] = useState(false);

  const wallpaper = useMemo(
    () => wallpapers.find((item) => item.id === id) ?? null,
    [wallpapers, id]
  );

  if (!wallpaper) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.textMuted }}>Wallpaper not found.</Text>
      </View>
    );
  }

  const favorite = isFavorite(wallpaper.id);
  const fullImageUrl = resolveImageUrl(serverUrl, wallpaper.imageUrl);

  const handleSaveToGallery = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please allow photo library permission so Backdrop can save wallpapers."
        );
        return;
      }

      const ext = wallpaper.imageUrl.split(".").pop() || "png";
      const localUri = `${FileSystem.cacheDirectory}${wallpaper.id}.${ext}`;
      const downloadResult = await FileSystem.downloadAsync(
        fullImageUrl,
        localUri
      );

      await MediaLibrary.saveToLibraryAsync(downloadResult.uri);
      const updated = await recordWallpaperDownload(serverUrl, wallpaper.id);
      if (updated) {
        updateWallpaperInState(updated);
      }

      Alert.alert(
        "Saved to Photos",
        `"${wallpaper.title}" has been saved to your gallery.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed";
      Alert.alert("Download failed", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.previewFrame,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Image
          source={{ uri: fullImageUrl }}
          style={[
            styles.previewImage,
            {
              aspectRatio: wallpaper.width / wallpaper.height,
            },
          ]}
          contentFit="contain"
          transition={200}
        />
      </View>

      <View
        style={[
          styles.infoCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.badges}>
          <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.badgeText, { color: colors.accent }]}>
              {wallpaper.category}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.card }]}>
            <Text style={[styles.badgeText, { color: colors.textMuted }]}>
              {formatOrientationLabel(wallpaper.orientation)}
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {wallpaper.title}
        </Text>

        <View style={[styles.metaGrid, { borderColor: colors.border }]}>
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
              Resolution
            </Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {formatResolution(wallpaper.width, wallpaper.height)}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
              Downloads
            </Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {wallpaper.downloads.toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => void handleSaveToGallery()}
            disabled={saving}
            style={[styles.saveBtn, { backgroundColor: colors.accent }]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="download-outline" size={19} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>Save to Photos</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => toggleFavorite(wallpaper.id)}
            style={[
              styles.favBtn,
              {
                backgroundColor: favorite ? "rgba(225, 29, 72, 0.12)" : colors.card,
                borderColor: favorite ? colors.danger : colors.border,
              },
            ]}
          >
            <Ionicons
              name={favorite ? "heart" : "heart-outline"}
              size={20}
              color={favorite ? colors.danger : colors.text}
            />
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  previewFrame: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  previewImage: {
    width: "100%",
    maxHeight: 460,
    borderRadius: 16,
  },
  infoCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  badges: {
    flexDirection: "row",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  metaGrid: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 12,
    gap: 16,
  },
  metaItem: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    fontSize: 12,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  favBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
