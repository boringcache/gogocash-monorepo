import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type CatalogBannerRow,
  listCatalogBanners,
} from "@admin/api/catalogApi";

export default function CatalogBannersRoute() {
  return (
    <CatalogListScreen<CatalogBannerRow>
      emptyLabel="No banners."
      fetchAll={listCatalogBanners}
      keyOf={(r) => r._id}
      loadingLabel="Loading banners"
      primary={(r) => r.title ?? r._id}
      secondary={(r) => r.placement ?? "—"}
    />
  );
}
