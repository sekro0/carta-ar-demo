import { Suspense } from "react";
import type { Metadata } from "next";
import { HubLive } from "@/components/hub/HubLive";
import { loadHub } from "@/lib/db/hub";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Demo",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Demo", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/app-180.png" },
};

export default function HubPage() {
  return (
    <Suspense fallback={<div aria-busy="true" className="flex-1" />}>
      <Hub />
    </Suspense>
  );
}

async function Hub() {
  return <HubLive initial={await loadHub(await createClient())} />;
}
