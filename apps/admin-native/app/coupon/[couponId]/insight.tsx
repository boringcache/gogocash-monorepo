import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import {
  type CouponInsights,
  getCouponInsights,
} from "@admin/api/couponInsightsApi";
import { BarChart } from "@admin/charts/BarChart";

export default function CouponInsightRoute() {
  const { couponId } = useLocalSearchParams<{ couponId: string }>();
  const key = couponId ?? "";
  const { data, isPending, error } = useQuery<CouponInsights | null>({
    queryKey: ["coupon", "insights", key],
    queryFn: async () =>
      getCouponInsights(await getSharedAdminApiClient(), key),
    enabled: key.trim().length > 0,
  });

  if (!key.trim()) return <Text style={styles.meta}>No coupon selected.</Text>;
  if (isPending)
    return <ActivityIndicator accessibilityLabel="Loading insights" />;
  if (error) {
    return (
      <Text accessibilityRole="alert" style={styles.meta}>
        Could not load insights: {error.message}
      </Text>
    );
  }
  if (!data)
    return <Text style={styles.meta}>No insights for this coupon.</Text>;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{data.name}</Text>
      <Text style={styles.meta}>
        {data.code} · {data.offerName}
      </Text>
      <BarChart
        data={[
          { label: "Detail views", value: data.detailViews },
          { label: "Code copies", value: data.codeCopies },
          { label: "Redemptions", value: data.usageAmount },
        ]}
        title="Engagement"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 6, padding: 16 },
  title: { fontSize: 20, fontWeight: "600" },
  meta: { fontSize: 13 },
});
