import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "@/lib/auth/server-session";
import { USER_ROLE } from "@/lib/auth/roles";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return {
    title: { default: t("title"), template: `%s · ${t("title")}` },
    robots: { index: false, follow: false },
  };
}

/**
 * Only admins see these pages. This is a convenience gate: every admin call
 * is also checked by the backend (`@RequireRoles(UserRole.ADMIN)`).
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  const user = session?.user;
  if (!user || user.isAnonymous) {
    redirect(`/auth/signin?redirect=${encodeURIComponent("/admin")}`);
  }
  if (user.role !== USER_ROLE.ADMIN) notFound();

  return (
    <div className="flex min-h-screen bg-muted/30">
      <AdminSidebar userName={user.name} />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
