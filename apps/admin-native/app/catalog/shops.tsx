import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import { type CatalogShopRow, listCatalogShops } from "@admin/api/catalogApi";

export default function CatalogShopsRoute() {
  return (
    <CatalogListScreen<CatalogShopRow>
      emptyLabel="No shops."
      fetchAll={listCatalogShops}
      keyOf={(r) => r._id}
      loadingLabel="Loading shops"
      primary={(r) => r.brand_name ?? r._id}
      secondary={(r) => r.shop_status ?? "—"}
    />
  );
}
