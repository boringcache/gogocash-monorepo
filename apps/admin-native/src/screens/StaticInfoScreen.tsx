import { ScrollView, StyleSheet, Text, View } from "react-native";

export type InfoSection = { heading?: string; body: string };

export type StaticInfoScreenProps = {
  title: string;
  sections: readonly InfoSection[];
};

/**
 * Shared shell for the prose-only screens (support, gogopass).
 *
 * On web these were `prose`-classed markup. There is no RN equivalent, and
 * translating each one into bespoke <Text> trees would duplicate the same
 * layout three times, so the content is data and the layout is here once.
 */
export function StaticInfoScreen({ title, sections }: StaticInfoScreenProps) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {sections.map((section, index) => (
        <View key={section.heading ?? String(index)} style={styles.section}>
          {section.heading ? (
            <Text style={styles.heading}>{section.heading}</Text>
          ) : null}
          <Text style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, padding: 20 },
  title: { fontSize: 22, fontWeight: "600" },
  section: { gap: 6 },
  heading: { fontSize: 16, fontWeight: "600" },
  body: { fontSize: 14, lineHeight: 21 },
});
