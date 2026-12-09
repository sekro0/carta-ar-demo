import type { StaffRole } from "@/lib/db/staff";

// Solo emails: la contraseña vive en DEMO_STAFF_PASSWORD (server-only). Ver scripts/seed-staff.mjs.
export const DEMO_ACCOUNTS: Record<StaffRole, string> = {
  admin: "admin@carta-demo.test",
  waiter: "mozo@carta-demo.test",
  kitchen: "cocina@carta-demo.test",
};

export const isDemoMode = () => process.env.NEXT_PUBLIC_DEMO_MODE === "true";
