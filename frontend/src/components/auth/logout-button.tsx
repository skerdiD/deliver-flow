import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";

export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="outline">
        Log out
      </Button>
    </form>
  );
}
