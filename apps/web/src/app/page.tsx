import { getAuthenticatedSession } from "@/lib/auth";
import { listCategories, listDropDetails, listWallpapers } from "@/lib/catalog";
import { GalleryApp } from "@/components/GalleryApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [wallpapers, categories, dropDetails, session] = await Promise.all([
    listWallpapers({ sort: "featured" }),
    listCategories(),
    listDropDetails(),
    getAuthenticatedSession().catch(() => null),
  ]);

  const user = session?.user ?? null;
  const safeWallpapers = wallpapers.map((w) => {
    if (!w.premium || user?.unlockedWallpaperIds.includes(w.id)) {
      return w;
    }
    return {
      ...w,
      imageUrl: w.thumbnailUrl || w.imageUrl,
    };
  });

  return (
    <GalleryApp
      initialWallpapers={safeWallpapers}
      initialCategories={categories}
      initialDrops={dropDetails.map((d) => d.name)}
      initialDropDetails={dropDetails}
      initialUser={user}
    />
  );
}
