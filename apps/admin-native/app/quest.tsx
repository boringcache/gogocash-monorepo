import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import { type QuestRow, listQuests } from "@admin/api/questApi";

export default function QuestRoute() {
  return (
    <CatalogListScreen<QuestRow>
      emptyLabel="No quests."
      fetchAll={listQuests}
      keyOf={(r) => r._id}
      loadingLabel="Loading quests"
      // `name` is absent on quests created before the field existed.
      primary={(r) => r.name ?? r._id}
      secondary={(r) =>
        `${r.publication_status ?? "—"} · rev ${r.revision_number ?? "—"}`
      }
    />
  );
}
