import { Platform } from "react-native";

import type { FaqsSectionId } from "@mobile/navigation/profileSectionNav";

/**
 * Scroll the FAQs page to a ?section= group (rail submenu deep-links).
 *
 * Mirrors `scrollWalletListIntoView`: web scrolls the group's anchor into
 * view by testID; native callers measure against the shell ScrollView via
 * `onNativeScroll`. Unknown sections never reach here — the nav parser
 * already narrowed them to null, and null means page top (no scroll).
 */
export function faqSectionAnchorTestId(section: FaqsSectionId): string {
  return `faq-group-${section}`;
}

export function scrollFaqSectionIntoView(
  section: FaqsSectionId,
  onNativeScroll?: (testId: string) => void,
): void {
  const testId = faqSectionAnchorTestId(section);
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const node = document.querySelector(`[data-testid="${testId}"]`);
    if (node && "scrollIntoView" in node) {
      (node as HTMLElement).scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }
  }
  onNativeScroll?.(testId);
}
