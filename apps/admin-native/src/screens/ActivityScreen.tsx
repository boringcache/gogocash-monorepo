import { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import {
  type AdminActivityEvent,
  listAdminActivity,
} from "@admin/api/activityApi";
import { useListQuery } from "@admin/lists/useListQuery";

export function ActivityScreen() {
  const fetcher = useCallback(
    async (args: { page: number; pageSize: number; search: string }) =>
      listAdminActivity(await getSharedAdminApiClient(), args),
    [],
  );

  const list = useListQuery<AdminActivityEvent>(fetcher);

  return (
    <View style={styles.container}>
      <TextInput
        accessibilityLabel="Search activity"
        autoCapitalize="none"
        onChangeText={list.setSearchInput}
        placeholder="Search"
        style={styles.input}
        value={list.searchInput}
      />

      {/* The error sits ABOVE the rows rather than replacing them: the previous
          page stays readable while the operator decides whether to retry. */}
      {list.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {list.error}
        </Text>
      ) : null}

      {list.isLoading && list.rows.length === 0 ? (
        <ActivityIndicator accessibilityLabel="Loading activity" />
      ) : null}

      <FlatList
        data={list.rows}
        keyExtractor={(item) => item._id}
        ListEmptyComponent={
          list.isLoading ? null : <Text style={styles.empty}>No activity.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.summary}>{item.summary}</Text>
            <Text style={styles.meta}>
              {item.actor_label ?? item.actor_type} · {item.action} ·{" "}
              {item.occurred_at}
            </Text>
          </View>
        )}
      />

      <View style={styles.pager}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !list.hasPreviousPage }}
          disabled={!list.hasPreviousPage}
          onPress={list.previousPage}
        >
          <Text style={styles.pagerText}>Previous</Text>
        </Pressable>
        <Text style={styles.pagerText}>
          {list.total === 0 ? "0" : `${list.page + 1} · ${list.total} total`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !list.hasNextPage }}
          disabled={!list.hasNextPage}
          onPress={list.nextPage}
        >
          <Text style={styles.pagerText}>Next</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 8, padding: 16 },
  input: { borderRadius: 8, borderWidth: 1, padding: 10 },
  row: { gap: 2, paddingVertical: 10 },
  summary: { fontSize: 15, fontWeight: "500" },
  meta: { fontSize: 12 },
  empty: { fontSize: 14, paddingVertical: 12 },
  error: { fontSize: 13 },
  pager: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  pagerText: { fontSize: 14 },
});
