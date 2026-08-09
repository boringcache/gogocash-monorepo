import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import { type OfferRow, getOffer } from "@admin/api/offersApi";

export default function BrandDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const key = id ?? "";
  const { data, isPending, error } = useQuery<OfferRow | null>({
    queryKey: ["offer", "detail", key],
    queryFn: async () => getOffer(await getSharedAdminApiClient(), key),
    enabled: key.trim().length > 0,
  });

  if (!key.trim()) return <Text style={styles.meta}>No brand selected.</Text>;
  if (isPending)
    return <ActivityIndicator accessibilityLabel="Loading brand" />;
  if (error) {
    return (
      <Text accessibilityRole="alert" style={styles.meta}>
        Could not load brand: {error.message}
      </Text>
    );
  }
  if (!data) return <Text style={styles.meta}>Brand not found.</Text>;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{data.offer_name ?? data._id}</Text>
      <Text style={styles.meta}>{data.categories ?? "—"}</Text>
      <Text style={styles.meta}>{data.status ?? "—"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 4, padding: 16 },
  title: { fontSize: 20, fontWeight: "600" },
  meta: { fontSize: 13, padding: 16 },
});
