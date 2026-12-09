import { Suspense } from "react";
import { HubLive } from "@/components/hub/HubLive";
import { loadHub } from "@/lib/db/hub";
import { createClient } from "@/lib/supabase/server";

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
