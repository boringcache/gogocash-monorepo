import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import { type SearchRuleRow, listSearchRules } from "@admin/api/contentApi";

export default function SearchConfigRoute() {
  return (
    <CatalogListScreen<SearchRuleRow>
      emptyLabel="No search rules."
      fetchAll={listSearchRules}
      keyOf={(r) => r.id}
      loadingLabel="Loading search rules"
      primary={(r) => r.offer_name ?? r.id}
      secondary={(r) =>
        `${r.treatment ?? "—"} · ${r.is_active ? "active" : "inactive"}`
      }
    />
  );
}
