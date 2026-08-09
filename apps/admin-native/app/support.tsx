import { SUPPORT_SECTIONS } from "@admin/content/staticScreens";
import { StaticInfoScreen } from "@admin/screens/StaticInfoScreen";

export default function SupportRoute() {
  return <StaticInfoScreen title="Support" sections={SUPPORT_SECTIONS} />;
}
