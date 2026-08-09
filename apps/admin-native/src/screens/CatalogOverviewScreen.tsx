import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import {
  listCatalogBanners,
  listCatalogProducts,
  listCatalogShops,
  listCommerceOrders,
} from "@admin/api/catalogApi";
import { BarChart } from "@admin/charts/BarChart";

/**
 * Catalogue overview: counts across the four collections.
 *
 * Reuses the four endpoints already ported for the individual list screens, so
 * this adds a screen without adding API surface. Each collection is its own
 * query rather than one combined fetch — a failing orders endpoint must not
 * blank the banner and shop counts too.
 *
 * The web version filters to `status === "published"` banners and
 * `shop_visible` shops. Those fields are not on the row types this app
 * declares, so the counts here are TOTALS and are labelled as such rather than
 * silently reporting a different number under the same words.
 */
export function CatalogOverviewScreen() {
  const client = () => getSharedAdminApiClient();
  const banners = useQuery({
    queryKey: ["catalog", "banners"],
    queryFn: async () => listCatalogBanners(await client()),
  });
  const shops = useQuery({
    queryKey: ["catalog", "shops"],
    queryFn: async () => listCatalogShops(await client()),
  });
  const products = useQuery({
    queryKey: ["catalog", "products"],
    queryFn: async () => listCatalogProducts(await client()),
  });
  const orders = useQuery({
    queryKey: ["commerce", "orders"],
    queryFn: async () => listCommerceOrders(await client()),
  });

  const all = [banners, shops, products, orders];
  if (all.every((q) => q.isPending)) {
    return <ActivityIndicator accessibilityLabel="Loading catalogue" />;
  }

  const failed = all.filter((q) => q.error);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {failed.length > 0 ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {failed.length} of 4 collections failed to load. Counts below exclude
          them.
        </Text>
      ) : null}
      <BarChart
        data={[
          { label: "Banners", value: banners.data?.total ?? 0 },
          { label: "Shops", value: shops.data?.total ?? 0 },
          { label: "Products", value: products.data?.total ?? 0 },
          { label: "Orders", value: orders.data?.total ?? 0 },
        ]}
        title="Catalogue totals"
      />
      <Text style={styles.note}>
        Totals, not the web overview&apos;s published/visible subsets.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, padding: 16 },
  note: { fontSize: 12, marginTop: 8 },
  error: { fontSize: 13 },
});
