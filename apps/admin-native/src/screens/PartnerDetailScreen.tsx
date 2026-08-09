import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import { type PartnerAppSummary, getPartner } from "@admin/api/partnersApi";

export type PartnerDetailScreenProps = { partnerKey: string };

/**
 * Read-only. The credential issue/revoke flows from the web screen are
 * deliberately NOT ported: they are write paths behind @Roles('approver'), and
 * one of them reveals a secret exactly once — which needs a considered
 * treatment on a device (clipboard, screenshot exposure, app-switcher preview)
 * rather than a straight port.
 */
export function PartnerDetailScreen({ partnerKey }: PartnerDetailScreenProps) {
  const { data, isPending, error } = useQuery<PartnerAppSummary | null>({
    queryKey: ["partners", "detail", partnerKey],
    queryFn: async () =>
      getPartner(await getSharedAdminApiClient(), partnerKey),
    // No key, no request: routing to this screen without one is a bug, and
    // hitting /admin/partners/ would list rather than 404.
    enabled: partnerKey.trim().length > 0,
  });

  if (!partnerKey.trim()) {
    return (
      <View style={styles.container}>
        <Text style={styles.meta}>No partner selected.</Text>
      </View>
    );
  }

  if (isPending) {
    return <ActivityIndicator accessibilityLabel="Loading partner" />;
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text accessibilityRole="alert" style={styles.error}>
          Could not load partner: {error.message}
        </Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.container}>
        <Text style={styles.meta}>Partner not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{data.display_name}</Text>
      <Text style={styles.label}>Key</Text>
      <Text style={styles.value}>{data.partner_key}</Text>
      <Text style={styles.label}>Status</Text>
      <Text style={styles.value}>{data.status}</Text>
      {data.created_at ? (
        <>
          <Text style={styles.label}>Created</Text>
          <Text style={styles.value}>{data.created_at}</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 4, padding: 16 },
  title: { fontSize: 20, fontWeight: "600", marginBottom: 8 },
  label: { fontSize: 12, marginTop: 10 },
  value: { fontSize: 16 },
  meta: { fontSize: 14 },
  error: { fontSize: 14 },
});
