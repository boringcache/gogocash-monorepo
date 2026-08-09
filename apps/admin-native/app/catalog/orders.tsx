import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type CommerceOrderRow,
  listCommerceOrders,
} from "@admin/api/catalogApi";

export default function CatalogOrdersRoute() {
  return (
    <CatalogListScreen<CommerceOrderRow>
      emptyLabel="No orders."
      fetchAll={listCommerceOrders}
      keyOf={(r) => r._id}
      loadingLabel="Loading orders"
      primary={(r) => r.user_id ?? r._id}
      secondary={(r) => `${r.status ?? "—"} · ${r.payment_status ?? "—"}`}
    />
  );
}
