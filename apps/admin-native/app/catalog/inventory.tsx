import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type CatalogProductRow,
  listCatalogProducts,
} from "@admin/api/catalogApi";

/**
 * The web `section="inventory"` view is products plus their stock state.
 * Products is the collection behind it; stock fields are not exposed on the
 * list endpoint, so this shows the product set rather than inventing a level.
 */
export default function CatalogInventoryRoute() {
  return (
    <CatalogListScreen<CatalogProductRow>
      emptyLabel="No products."
      fetchAll={listCatalogProducts}
      keyOf={(r) => r._id}
      loadingLabel="Loading inventory"
      primary={(r) => r.title ?? r._id}
      secondary={(r) => r.status ?? "—"}
    />
  );
}
