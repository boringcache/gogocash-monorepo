import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@mobile/components/MotionPressable";
import { useCopy } from "@mobile/i18n/useCopy";
import type { ThemeColors } from "@mobile/theme/colorPalettes";
import { useThemedStyles } from "@mobile/theme/useThemedStyles";
import { radii, spacing, typography } from "@mobile/theme/tokens";

/**
 * Confirm prompt shown before tearing down the session. Shared by the mobile
 * profile hub and the desktop profile sidebar so the copy + styling stay aligned.
 *
 * Presented as a centered modal overlay (founder Seeker, 2026-07-27) — never an
 * inline card under the Log Out row, which scrolled with the profile list.
 */
export function LogoutConfirmCard({
  onCancel,
  onConfirm,
  pending,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  const tc = useCopy();
  const styles = useThemedStyles(createLogoutConfirmCardStyles);
  return (
    // onRequestClose: Android hardware/gesture back while Modal is visible.
    <Modal
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
      transparent
      visible
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={pending ? undefined : onCancel}
          style={styles.backdrop}
        />
        <View
          {...({ role: "dialog" } as const)}
          accessibilityLabel={tc("Log out of GoGoCash?")}
          style={styles.card}
        >
          <Text style={styles.title}>{tc("Log out of GoGoCash?")}</Text>
          <Text style={styles.body}>
            {tc("This clears your saved session on this device before returning to sign in.")}
          </Text>
          <View style={styles.actions}>
            <MotionPressable
              accessibilityRole="button"
              disabled={pending}
              onPress={onCancel}
              pressScale={0.98}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>{tc("Cancel")}</Text>
            </MotionPressable>
            <MotionPressable
              accessibilityRole="button"
              disabled={pending}
              onPress={onConfirm}
              pressScale={0.98}
              style={styles.confirmButton}
            >
              <Text style={styles.confirmText}>{pending ? tc("Logging out") : tc("Log out")}</Text>
            </MotionPressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createLogoutConfirmCardStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      alignItems: "center",
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
    },
    backdrop: {
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      bottom: 0,
      left: 0,
      position: "absolute",
      right: 0,
      top: 0,
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      gap: spacing.sm,
      maxWidth: 360,
      padding: spacing.md,
      width: "100%",
      zIndex: 1,
    },
    title: {
      color: colors.ink,
      fontFamily: typography.family,
      fontSize: typography.body,
      fontWeight: "800",
    },
    body: {
      color: colors.muted,
      fontFamily: typography.family,
      fontSize: typography.caption,
      lineHeight: 18,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    cancelButton: {
      alignItems: "center",
      borderColor: colors.borderStrong,
      borderRadius: radii.chip,
      borderWidth: 1,
      flex: 1,
      justifyContent: "center",
      minHeight: 40,
    },
    cancelText: {
      color: colors.accent,
      fontFamily: typography.family,
      fontSize: typography.caption,
      fontWeight: "700",
    },
    confirmButton: {
      alignItems: "center",
      backgroundColor: colors.primary,
      borderRadius: radii.chip,
      flex: 1,
      justifyContent: "center",
      minHeight: 40,
    },
    confirmText: {
      color: colors.white,
      fontFamily: typography.family,
      fontSize: typography.caption,
      fontWeight: "800",
    },
  });
}
