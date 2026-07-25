import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE_NAME, getUserIdFromToken } from "@/lib/auth";
import { getSummary, getUserById, listAuditLogs, listCategories, listMovements, listProducts } from "@/lib/store";
import { DashboardClient } from "@/components/dashboard-client";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  const userId = getUserIdFromToken(token);

  if (!userId) {
    redirect("/");
  }

  const user = getUserById(userId);

  if (!user) {
    redirect("/");
  }

  return (
    <DashboardClient
      initialSummary={getSummary()}
      initialCategories={listCategories()}
      initialProducts={listProducts({ status: "all" })}
      initialMovements={listMovements(12)}
      initialAuditLogs={listAuditLogs(12)}
      currentUserLabel={`${user.name} (${user.email})`}
    />
  );
}