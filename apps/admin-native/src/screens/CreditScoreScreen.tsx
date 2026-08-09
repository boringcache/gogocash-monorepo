import { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import {
  type CreditScoreRow,
  listCreditScores,
} from "@admin/api/adminModulesApi";
import { useListQuery } from "@admin/lists/useListQuery";

export function CreditScoreScreen() {
  const fetcher = useCallback(
    async (args: { page: number; pageSize: number; search: string }) =>
      listCreditScores(await getSharedAdminApiClient(), args),
    [],
  );
  const list = useListQuery<CreditScoreRow>(fetcher);

  return (
    <View style={styles.container}>
      <TextInput
        accessibilityLabel="Search credit scores"
        autoCapitalize="none"
        onChangeText={list.setSearchInput}
        placeholder="Search"
        style={styles.input}
        value={list.searchInput}
      />
      {list.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {list.error}
        </Text>
      ) : null}
      {list.isLoading && list.rows.length === 0 ? (
        <ActivityIndicator accessibilityLabel="Loading credit scores" />
      ) : null}
      <FlatList
        data={list.rows}
        keyExtractor={(item) => item.userId}
        ListEmptyComponent={
          list.isLoading ? null : (
            <Text style={styles.empty}>No credit scores.</Text>
          )
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.name}>
              {item.userName ?? item.email ?? item.userId}
            </Text>
            <Text style={styles.meta}>
              {item.currentScore ?? "—"} · {item.tier ?? "—"}
            </Text>
          </View>
        )}
      />
      <Text style={styles.meta}>{list.total} total</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 8, padding: 16 },
  input: { borderRadius: 8, borderWidth: 1, padding: 10 },
  row: { gap: 2, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: "500" },
  meta: { fontSize: 12 },
  empty: { fontSize: 14, paddingVertical: 12 },
  error: { fontSize: 13 },
});
