import { AuthShell } from "@/components/auth/auth-shell";
import { redirectIfAuthenticated } from "@/routes/session";
import { LoginForm } from "./login-form";
import { useLocation } from "react-router";

export const metadata = {
  title: "Sign in",
};

export async function loader() {
  await redirectIfAuthenticated();
  return null;
}
export default function LoginPage() {
  const location = useLocation();
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage projects or check delivery progress."
    >
      <LoginForm key={location.search} />
    </AuthShell>
  );
}
