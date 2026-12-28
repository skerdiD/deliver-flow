import { demoLogin, logout } from "@/api/auth";
import { navigateTo } from "@/routes/navigation";
import { toast } from "sonner";

export async function signOutAction() {
  try {
    await logout();
    await navigateTo("/login");
  } catch {
    toast.error("We could not sign you out. Please try again.");
  }
}
export async function demoLoginAction(formData: FormData) {
  try {
    const session = await demoLogin(String(formData.get("role")));
    await navigateTo(session.redirectTo);
  } catch {
    await navigateTo("/login?error=demo_signin_failed");
  }
}
