import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import { type PartnerAppSummary, listPartners } from "@admin/api/partnersApi";

export function PartnersScreen() {
  const { data, isPending, error } = useQuery<PartnerAppSummary[]>({
    queryKey: ["partners", "list"],
    queryFn: async () => listPartners(await getSharedAdminApiClient()),
  });

  if (isPending)
    return <ActivityIndicator accessibilityLabel="Loading partners" />;

  // Surface the failure. An empty table on an auth error is how a broken
  // session gets mistaken for "no partners yet".
  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>
          Could not load partners: {error.message}
        </Text>
      </View>
    );
  }

  if (!data || data.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>No partners yet.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.partner_key}
      contentContainerStyle={styles.container}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.name}>{item.display_name}</Text>
          <Text style={styles.meta}>{item.partner_key}</Text>
          <Text style={styles.meta}>{item.status}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, padding: 16 },
  row: { borderRadius: 8, gap: 2, padding: 12 },
  name: { fontSize: 16, fontWeight: "600" },
  meta: { fontSize: 13 },
  empty: { fontSize: 14 },
  error: { fontSize: 14 },
});
