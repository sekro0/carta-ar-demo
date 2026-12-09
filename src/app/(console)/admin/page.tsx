import { Suspense } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/db/staff";
import { AdminBoard } from "@/components/admin/AdminBoard";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { AccessDenied } from "@/components/console/AccessDenied";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const staff = await requireStaff(["admin"], "/admin");
  if (staff === "forbidden") return <AccessDenied area="al panel de administración" />;
  return <AdminBoard staff={{ display_name: staff.display_name, role: staff.role }} />;
}
