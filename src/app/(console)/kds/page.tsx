import { Suspense } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/db/staff";
import { KitchenBoard } from "@/components/kds/KitchenBoard";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { AccessDenied } from "@/components/console/AccessDenied";

export const metadata: Metadata = { title: "Cocina" };

export default function KdsPage() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const staff = await requireStaff(["admin", "kitchen"], "/kds");
  if (staff === "forbidden") return <AccessDenied area="a la cocina" />;
  return <KitchenBoard staff={{ display_name: staff.display_name, role: staff.role }} />;
}
