import { GOGOPASS_SECTIONS } from "@admin/content/staticScreens";
import { StaticInfoScreen } from "@admin/screens/StaticInfoScreen";

export default function GoGoPassRoute() {
  return <StaticInfoScreen title="GoGoPass" sections={GOGOPASS_SECTIONS} />;
}
