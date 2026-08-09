import { CatalogListScreen } from "@admin/screens/CatalogListScreen";
import {
  type LegalRevisionRow,
  listLegalRevisions,
} from "@admin/api/contentApi";

export default function LegalRoute() {
  return (
    <CatalogListScreen<LegalRevisionRow>
      emptyLabel="No legal documents."
      fetchAll={listLegalRevisions}
      keyOf={(r) => r.id}
      loadingLabel="Loading legal documents"
      primary={(r) => r.title ?? r.slug ?? r.id}
      secondary={(r) => `v${r.version ?? "—"} · ${r.status ?? "—"}`}
    />
  );
}
