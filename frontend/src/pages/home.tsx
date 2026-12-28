import { LandingPage } from "@/features/marketing/landing-page";
import { redirect } from "@/lib/navigation";
import { readSession } from "@/routes/session";
export async function loader() {
  const session = await readSession();
  if (session.authenticated) redirect(session.redirectTo);
  return null;
}
export default function Home() {
  return <LandingPage />;
}
