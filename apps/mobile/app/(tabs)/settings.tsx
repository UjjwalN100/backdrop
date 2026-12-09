import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/context/ThemeContext";
import { useBackdrop } from "@/context/BackdropContext";

export default function SettingsScreen() {
  const { theme, colors, setTheme } = useAppTheme();
  const { serverUrl, setServerUrl, refreshWallpapers } = useBackdrop();

  const [urlInput, setUrlInput] = useState(serverUrl);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const handleSaveAndTest = async () => {
    setTesting(true);
    setStatusMessage(null);
    const cleaned = urlInput.trim().replace(/\/+$/, "");
    await setServerUrl(cleaned);

    try {
      const res = await fetch(`${cleaned}/api/health`);
      if (!res.ok) {
        setStatusMessage(`Server responded with status ${res.status}`);
      } else {
        const data = (await res.json()) as { count?: number };
        setStatusMessage(
          `Connected! Catalog has ${data.count ?? 0} wallpapers.`
        );
        await refreshWallpapers();
      }
    } catch {
      setStatusMessage(
        "Could not connect. Ensure Next.js Web is running and your phone is on the same Wi-Fi."
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.bg }]}
      edges={["top"]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

        {/* Theme Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Appearance
          </Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>
            Switch between Light and Dark mode anytime.
          </Text>

          <View style={styles.themeRow}>
            {(["light", "dark"] as const).map((mode) => {
              const active = theme === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setTheme(mode)}
                  style={[
                    styles.themeOption,
                    {
                      backgroundColor: active ? colors.accentSoft : colors.card,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={mode === "dark" ? "moon" : "sunny"}
                    size={18}
                    color={active ? colors.accent : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.themeOptionText,
                      { color: active ? colors.accent : colors.text },
                    ]}
                  >
                    {mode === "dark" ? "Dark Mode" : "Light Mode"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Server Connection Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Backdrop Server URL
          </Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>
            Point to your Next.js Backdrop server (use your computer&apos;s Wi-Fi IP like http://192.168.1.10:3000 when testing on a real phone).
          </Text>

          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.1.10:3000"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          <Pressable
            onPress={() => void handleSaveAndTest()}
            disabled={testing}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.primaryBtnText}>
              {testing ? "Testing..." : "Save & Test Connection"}
            </Text>
          </Pressable>

          {statusMessage && (
            <Text style={[styles.statusText, { color: colors.textMuted }]}>
              {statusMessage}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: 16,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  themeRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  themeOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  themeOptionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    marginTop: 4,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  statusText: {
    fontSize: 12,
    marginTop: 4,
  },
});
