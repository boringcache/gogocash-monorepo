import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

export default function IndexScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>GoGoCash Admin</Text>
      <Text style={styles.body}>
        Dark build. Native sign-in requires ADMIN_NATIVE_SESSION_ENABLED on the
        API.
      </Text>
      <Link href="/partners" style={styles.link}>
        Partners
      </Link>
      <Link href="/activity" style={styles.link}>
        Activity
      </Link>
      <Link href="/mycashback" style={styles.link}>
        MyCashback users
      </Link>
      <Link href="/category" style={styles.link}>
        Categories
      </Link>
      <Link href="/gogopass" style={styles.link}>
        GoGoPass
      </Link>
      <Link href="/support" style={styles.link}>
        Support
      </Link>
      <Link href="/sign-in" style={styles.link}>
        Sign in
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12, justifyContent: "center", padding: 24 },
  title: { fontSize: 24, fontWeight: "600" },
  body: { fontSize: 14, lineHeight: 20 },
  link: { fontSize: 16, paddingVertical: 8 },
});
