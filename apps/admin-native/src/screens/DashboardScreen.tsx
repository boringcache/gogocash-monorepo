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
  type DashboardStats,
  type DashboardSummary,
  getDashboardStats,
  getDashboardSummary,
} from "@admin/api/dashboardApi";
import { BarChart } from "@admin/charts/BarChart";

/**
 * A focused subset of the web dashboard (~2,364 client LOC), not a mirror.
 *
 * The two queries are independent on purpose: the summary aggregates
 * conversions and withdrawals and is the more likely to fail or lag, and it
 * must not blank the cheap user counts when it does.
 */
export function DashboardScreen() {
  const stats = useQuery<DashboardStats>({
    queryKey: ["dashboard", "stats"],
    queryFn: async () => getDashboardStats(await getSharedAdminApiClient()),
  });
  const summary = useQuery<DashboardSummary>({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => getDashboardSummary(await getSharedAdminApiClient()),
  });

  if (stats.isPending && summary.isPending) {
    return <ActivityIndicator accessibilityLabel="Loading dashboard" />;
  }

  const withdraw = summary.data?.withdrawByStatus;
  const currency = summary.data?.currency ?? "";

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Users</Text>
      {stats.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not load user counts: {stats.error.message}
        </Text>
      ) : (
        <BarChart
          data={[
            { label: "GoGoCash", value: stats.data?.gogocashUsers ?? 0 },
            { label: "MyCashback", value: stats.data?.mycashbackUsers ?? 0 },
          ]}
        />
      )}

      <Text style={styles.heading}>Withdrawals</Text>
      {summary.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not load summary: {summary.error.message}
        </Text>
      ) : (
        <>
          <BarChart
            data={[
              { label: "Pending", value: withdraw?.pending.count ?? 0 },
              { label: "Approved", value: withdraw?.approved.count ?? 0 },
              { label: "Rejected", value: withdraw?.rejected.count ?? 0 },
            ]}
            title="By status (count)"
          />
          <View style={styles.stat}>
            <Text style={styles.label}>Conversions</Text>
            <Text style={styles.value}>
              {summary.data?.conversionCount ?? 0}
            </Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.label}>Total payout</Text>
            <Text style={styles.value}>
              {summary.data?.conversionTotalPayout ?? 0} {currency}
            </Text>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, padding: 16 },
  heading: { fontSize: 16, fontWeight: "600", marginTop: 12 },
  stat: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  label: { fontSize: 13 },
  value: { fontSize: 15, fontWeight: "500" },
  error: { fontSize: 13 },
});
