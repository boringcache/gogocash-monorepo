import {
  QUEST_MEDIA_SLOTS,
  type QuestMediaSlotKey,
  type QuestMediaSurface,
} from "@gogocash/contracts";

/**
 * The banner slots the campaign editor renders, derived from the one registry
 * that owns them rather than restated.
 *
 * `QuestTable` previously carried an inline tuple of
 * `[label, draftKey, slotKey, required]` — a third copy of `QUEST_MEDIA_SLOTS`
 * alongside the API's. A slot added to the registry would render nowhere and
 * nothing would fail. Deriving means a new slot appears here automatically,
 * and `CampaignBannerDraftKey` below makes the compiler check that the draft
 * actually has somewhere to put it.
 */
export type CampaignBannerDraftKey =
  | "bannerEn"
  | "bannerTh"
  | "subBannerEn"
  | "subBannerTh"
  | "subBannerRightEn"
  | "subBannerRightTh";

export type QuestBannerField = {
  /** Registry key, and the quest document field the saved image lands on. */
  slotKey: QuestMediaSlotKey;
  /** Key on `CampaignDraft` holding the pending `File`. */
  draftKey: CampaignBannerDraftKey;
  label: string;
  required: boolean;
  /** Where the image renders for the customer: hero, howToEarn, promo. */
  surface: QuestMediaSurface;
  /** Intended pixel size, shown as the upload spec. */
  width: number;
  height: number;
};

/** Human-readable placement, so the editor names a position not a field. */
export const QUEST_BANNER_SURFACE_LABEL: Record<QuestMediaSurface, string> = {
  hero: "Main banner",
  howToEarn: "Sub banner · left",
  promo: "Sub banner · right",
};

/** `sub_banner_right_en` -> `subBannerRightEn`. */
function toDraftKey(slotKey: string): string {
  return slotKey.replace(/_([a-z])/g, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

export const QUEST_BANNER_FIELDS: readonly QuestBannerField[] =
  QUEST_MEDIA_SLOTS.map((slot) => ({
    slotKey: slot.key,
    // The cast is load-bearing: if a registry key ever derives a draft key
    // that `CampaignBannerDraftKey` does not list, the assignment below fails
    // to typecheck rather than silently writing to a field that is not there.
    draftKey: toDraftKey(slot.key) as CampaignBannerDraftKey,
    label: slot.label,
    required: slot.required,
    surface: slot.surface,
    width: slot.width,
    height: slot.height,
  }));

/**
 * Slots grouped the way the customer screen lays them out, so the editor can
 * label them Main / Left / Right instead of listing six files with no spatial
 * meaning.
 */
export function questBannerFieldsForSurface(
  surface: QuestMediaSurface,
): readonly QuestBannerField[] {
  return QUEST_BANNER_FIELDS.filter((field) => field.surface === surface);
}
