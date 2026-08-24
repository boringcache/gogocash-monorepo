import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  cmsMarketsForCountrySet,
  defaultCmsMarket,
} from "@admin/api/adminCmsMarket";
import type { AdminCountrySet } from "@admin/auth/adminGeoScope";
import {
  buttonStyle,
  buttonTextStyle,
  space,
  useThemedStyles,
  type AdminTheme,
} from "@admin/theme";

export function CmsMarketBar({
  countrySet,
  market,
  onChange,
}: {
  countrySet: AdminCountrySet | undefined;
  market: string;
  onChange: (market: string) => void;
}) {
  const styles = useThemedStyles(createCmsMarketBarStyles);
  const options = cmsMarketsForCountrySet(countrySet);
  if (options.length <= 1) return null;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Market"
      style={styles.row}
    >
      {options.map((code) => {
        const selected = code === market;
        return (
          <Pressable
            key={code}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(code)}
            style={selected ? styles.chipSelected : styles.chip}
          >
            <Text style={selected ? styles.chipTextSelected : styles.chipText}>
              {code}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function initialCmsMarket(
  countrySet: AdminCountrySet | undefined,
): string {
  return defaultCmsMarket(countrySet);
}

function createCmsMarketBarStyles(t: AdminTheme) {
  return StyleSheet.create({
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space.xs,
    },
    chip: {
      ...buttonStyle(t.colors, "secondary"),
      minHeight: 44,
      paddingHorizontal: space.md,
    },
    chipSelected: {
      ...buttonStyle(t.colors, "primary"),
      minHeight: 44,
      paddingHorizontal: space.md,
    },
    chipText: buttonTextStyle(t.colors, "secondary"),
    chipTextSelected: buttonTextStyle(t.colors, "primary"),
  });
}
