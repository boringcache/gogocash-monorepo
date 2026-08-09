import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, ScrollView, StyleSheet, Text } from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import {
  getDashboardStats,
  getDashboardSummary,
} from "@admin/api/dashboardApi";
import { listPartners } from "@admin/api/partnersApi";
import { BarChart } from "@admin/charts/BarChart";

/**
 * Executive summary from REAL endpoints.
 *
 * The web /executive renders applyExecutiveFilters() over 284 lines of
 * fixtures in src/data/executive/mockExecutiveData.ts — every figure on it is
 * invented, and it says so in its own UI. Porting that would have shipped
 * fabricated funnel, cohort and waterfall numbers to a phone.
 *
 * So this is not a port of that screen. It is the subset of its KPIs that a
 * real endpoint can answer, sourced from endpoints already ported and tested:
 *
 *   users          /admin/dashboard/stats
 *   conversions    /admin/dashboard/summary
 *   withdrawals    /admin/dashboard/summary
 *   partners       /admin/partners
 *
 * Everything the mock also showed — monthly active users, GMV, net revenue,
 * cashback issued, the funnel, the cohort grid, the revenue waterfall, the
 * merchant leaderboard — has NO backing endpoint. Those are named at the bottom
 * of the screen rather than omitted silently, because an executive screen that
 * quietly drops metrics is worse than one that says which are missing.
 */

const UNSOURCED = [
  "Monthly active users",
  "GMV",
  "Net revenue",
  "Cashback issued",
  "Acquisition funnel",
  "Retention cohorts",
  "Revenue waterfall",
  "Merchant leaderboard",
];

export function ExecutiveScreen() {
  const client = () => getSharedAdminApiClient();
  const stats = useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: async () => getDashboardStats(await client()),
  });
  const summary = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => getDashboardSummary(await client()),
  });
  const partners = useQuery({
    queryKey: ["partners", "list"],
    queryFn: async () => listPartners(await client()),
  });

  if (stats.isPending && summary.isPending && partners.isPending) {
    return <ActivityIndicator accessibilityLabel="Loading executive summary" />;
  }

  const failed = [stats, summary, partners].filter((q) => q.error).length;
  const withdraw = summary.data?.withdrawByStatus;
  const currency = summary.data?.currency ?? "";

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {failed > 0 ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {failed} of 3 sources failed. Figures below exclude them.
        </Text>
      ) : null}

      <BarChart
        data={[
          { label: "GoGoCash", value: stats.data?.gogocashUsers ?? 0 },
          { label: "MyCashback", value: stats.data?.mycashbackUsers ?? 0 },
        ]}
        title="Registered users"
      />

      <BarChart
        data={[
          { label: "Pending", value: withdraw?.pending.count ?? 0 },
          { label: "Approved", value: withdraw?.approved.count ?? 0 },
          { label: "Rejected", value: withdraw?.rejected.count ?? 0 },
        ]}
        title="Withdrawals by status"
      />

      <Text style={styles.kpi}>
        Conversions: {summary.data?.conversionCount ?? 0}
      </Text>
      <Text style={styles.kpi}>
        Total payout: {summary.data?.conversionTotalPayout ?? 0} {currency}
      </Text>
      <Text style={styles.kpi}>Partners: {partners.data?.length ?? 0}</Text>

      <Text style={styles.heading}>Not shown — no data source</Text>
      {UNSOURCED.map((metric) => (
        <Text key={metric} style={styles.missing}>
          {metric}
        </Text>
      ))}
      <Text style={styles.note}>
        The web executive dashboard renders these from fixtures, not from the
        API. They are listed rather than invented.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6, padding: 16 },
  kpi: { fontSize: 15, paddingVertical: 4 },
  heading: { fontSize: 14, fontWeight: "600", marginTop: 20 },
  missing: { fontSize: 13, paddingVertical: 2 },
  note: { fontSize: 12, marginTop: 10 },
  error: { fontSize: 13 },
});
