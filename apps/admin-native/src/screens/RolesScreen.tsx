import { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import { type RoleRow, listRoles } from "@admin/api/adminUsersApi";
import { useListQuery } from "@admin/lists/useListQuery";

export function RolesScreen() {
  // Roles are unpaginated and unsearched upstream; the hook still owns loading
  // and error state so this screen behaves like every other list.
  const fetcher = useCallback(
    async () => listRoles(await getSharedAdminApiClient()),
    [],
  );
  const list = useListQuery<RoleRow>(fetcher);

  return (
    <View style={styles.container}>
      {list.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {list.error}
        </Text>
      ) : null}
      {list.isLoading && list.rows.length === 0 ? (
        <ActivityIndicator accessibilityLabel="Loading roles" />
      ) : null}
      <FlatList
        data={list.rows}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          list.isLoading ? null : <Text style={styles.empty}>No roles.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.name}>
              {item.label}
              {item.system ? " (built-in)" : ""}
            </Text>
            <Text style={styles.meta}>{item.description ?? item.id}</Text>
          </View>
        )}
      />
      <Text style={styles.meta}>{list.total} total</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 8, padding: 16 },
  row: { gap: 2, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: "500" },
  meta: { fontSize: 12 },
  empty: { fontSize: 14, paddingVertical: 12 },
  error: { fontSize: 13 },
});
