import { listCategories, listWallpapers } from "@/lib/catalog";
import { GalleryApp } from "@/components/GalleryApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [wallpapers, categories] = await Promise.all([
    listWallpapers({ sort: "featured" }),
    listCategories(),
  ]);
  return (
    <GalleryApp
      initialWallpapers={wallpapers}
      initialCategories={categories}
    />
  );
}
