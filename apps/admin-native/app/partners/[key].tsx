import { useLocalSearchParams } from "expo-router";

import { PartnerDetailScreen } from "@admin/screens/PartnerDetailScreen";

export default function PartnerDetailRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <PartnerDetailScreen partnerKey={key ?? ""} />;
}
