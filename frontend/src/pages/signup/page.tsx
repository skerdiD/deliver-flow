import { AuthShell } from "@/components/auth/auth-shell";
import { redirectIfAuthenticated } from "@/routes/session";
import { SignupForm } from "./signup-form";

export const metadata = {
  title: "Create workspace",
};

export async function loader() {
  await redirectIfAuthenticated();
  return null;
}
export default function SignupPage() {
  return (
    <AuthShell
      title="Create your DeliverFlow workspace"
      description="Start a workspace to manage clients, projects, files, payments, feedback, and approvals."
    >
      <SignupForm />
    </AuthShell>
  );
}
