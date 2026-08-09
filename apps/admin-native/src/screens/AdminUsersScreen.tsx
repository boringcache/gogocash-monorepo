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
  type AdminAccountRow,
  listAdminAccounts,
} from "@admin/api/adminUsersApi";
import { useListQuery } from "@admin/lists/useListQuery";

export function AdminUsersScreen() {
  const fetcher = useCallback(
    async (args: { page: number; pageSize: number; search: string }) =>
      listAdminAccounts(await getSharedAdminApiClient(), args),
    [],
  );
  const list = useListQuery<AdminAccountRow>(fetcher);

  return (
    <View style={styles.container}>
      <TextInput
        accessibilityLabel="Search admins"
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
        <ActivityIndicator accessibilityLabel="Loading admins" />
      ) : null}
      <FlatList
        data={list.rows}
        keyExtractor={(item) => item._id}
        ListEmptyComponent={
          list.isLoading ? null : <Text style={styles.empty}>No admins.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.name}>
              {item.username ?? item.email ?? item._id}
            </Text>
            <Text style={styles.meta}>
              {item.email ?? "—"} · {item.role ?? "no role"}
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
