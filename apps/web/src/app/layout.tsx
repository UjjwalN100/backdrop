import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "Backdrop — Curated Wallpapers for Web & Mobile",
  description:
    "Discover, preview, and download curated high-resolution wallpapers for your phone and desktop.",
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('backdrop_theme');
    var isDark = stored ? stored === 'dark' : !window.matchMedia('(prefers-color-scheme: light)').matches;
    if (isDark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="relative min-h-screen overflow-x-hidden transition-colors duration-200 selection:bg-slate-900 selection:text-white dark:selection:bg-white dark:selection:text-slate-950">
        <div
          aria-hidden="true"
          className="ambient-mesh-light pointer-events-none fixed inset-0 -z-10"
        />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
