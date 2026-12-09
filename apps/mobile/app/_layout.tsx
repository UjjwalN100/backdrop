import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useAppTheme } from "@/context/ThemeContext";
import { BackdropProvider } from "@/context/BackdropContext";

function RootNavigator() {
  const { theme, colors } = useAppTheme();

  return (
    <>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="wallpaper/[id]"
          options={{
            title: "Wallpaper Preview",
            headerBackTitle: "Back",
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <BackdropProvider>
        <RootNavigator />
      </BackdropProvider>
    </ThemeProvider>
  );
}
