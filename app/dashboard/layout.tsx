import { requireSession } from "@/server/auth/session";
import { AppShell } from "@/components/dashboard/app-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return <AppShell key={user.id} name={user.name} userId={user.id}>{children}</AppShell>;
}
