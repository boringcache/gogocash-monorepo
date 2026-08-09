import { SignInScreen } from "@admin/screens/SignInScreen";
import { useAdminSession } from "@admin/auth/useAdminSession";

export default function SignInRoute() {
  const { state, signIn } = useAdminSession();
  return <SignInScreen state={state} onSubmit={(e, p) => void signIn(e, p)} />;
}
