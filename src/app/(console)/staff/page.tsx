import { Suspense } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/db/staff";
import { StaffBoard } from "@/components/staff/StaffBoard";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { AccessDenied } from "@/components/console/AccessDenied";

export const metadata: Metadata = {
  title: "Salón",
  manifest: "/staff.manifest.json",
  appleWebApp: { capable: true, title: "Salón", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/staff-180.png" },
};

export default function StaffPage() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const staff = await requireStaff(["admin", "waiter"], "/staff");
  if (staff === "forbidden") return <AccessDenied area="al salón" />;
  return <StaffBoard staff={{ display_name: staff.display_name, role: staff.role }} />;
}
