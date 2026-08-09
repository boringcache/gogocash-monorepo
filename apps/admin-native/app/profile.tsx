import { ProfileScreen } from "@admin/screens/ProfileScreen";
import { useAdminSession } from "@admin/auth/useAdminSession";

export default function ProfileRoute() {
  const { state, signOut } = useAdminSession();
  return <ProfileScreen state={state} onSignOut={() => void signOut()} />;
}
