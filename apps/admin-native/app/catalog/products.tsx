import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type CatalogProductRow,
  listCatalogProducts,
} from "@admin/api/catalogApi";

export default function CatalogProductsRoute() {
  return (
    <CatalogListScreen<CatalogProductRow>
      emptyLabel="No products."
      fetchAll={listCatalogProducts}
      keyOf={(r) => r._id}
      loadingLabel="Loading products"
      primary={(r) => r.title ?? r._id}
      secondary={(r) => r.status ?? "—"}
    />
  );
}
