import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type DiscoverSectionRow,
  listDiscoverSections,
} from "@admin/api/contentApi";

export default function DiscoverRoute() {
  return (
    <CatalogListScreen<DiscoverSectionRow>
      emptyLabel="No discover sections."
      fetchAll={listDiscoverSections}
      keyOf={(r) => r.id}
      loadingLabel="Loading discover sections"
      primary={(r) => r.type ?? r.id}
      secondary={(r) => `${r.itemCount} items`}
    />
  );
}
