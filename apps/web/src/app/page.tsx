import { listCategories, listDrops, listWallpapers } from "@/lib/catalog";
import { GalleryApp } from "@/components/GalleryApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [wallpapers, categories, drops] = await Promise.all([
    listWallpapers({ sort: "featured" }),
    listCategories(),
    listDrops(),
  ]);
  return (
    <GalleryApp
      initialWallpapers={wallpapers}
      initialCategories={categories}
      initialDrops={drops}
    />
  );
}
