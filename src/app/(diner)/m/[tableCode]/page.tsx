import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTableMenu } from "@/lib/db/menu";
import { MenuView } from "@/components/menu/MenuView";
import { MenuSkeleton } from "@/components/menu/MenuSkeleton";
import { getCookieSession } from "@/lib/db/session";
import { listCart } from "@/lib/db/cart";
import { listOrders } from "@/lib/db/orders";
import { listCalls } from "@/lib/db/calls";
import { TableSessionProvider } from "@/stores/table-session";
import { onAccent } from "@/lib/color";
import { serviceModeOf } from "@/lib/validators/admin";

type Props = {
  params: Promise<{ tableCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TablePage(props: Props) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <TableMenu {...props} />
    </Suspense>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

async function TableMenu({ params, searchParams }: Props) {
  const [{ tableCode }, query] = await Promise.all([params, searchParams]);
  const menu = await getTableMenu(tableCode);
  if (!menu) notFound();

  const accent = HEX.test(menu.venue.accent_color) ? menu.venue.accent_color : "#9E472A";
  const plateDishId = typeof query.plato === "string" ? query.plato : null;

  const session = await getCookieSession();
  const sessionId = session && session.id === menu.table.activeSessionId ? session.id : null;
  const [items, orders, calls] = sessionId
    ? await Promise.all([listCart(sessionId), listOrders(sessionId), listCalls(sessionId)])
    : [[], [], []];

  return (
    <>
      {/* :root para que también lo hereden drawers y modales portaleados */}
      <style>{`:root{--venue-accent:${accent};--venue-accent-ink:${onAccent(accent)}}`}</style>
      <TableSessionProvider
        init={{
          tableCode: menu.table.code,
          isOpen: menu.table.isOpen,
          pinRequired: menu.venue.require_table_pin,
          assisted: serviceModeOf(menu.venue.service_mode) === "assisted",
          sessionId,
          items,
          orders,
          calls,
        }}
      >
        <MenuView menu={menu} initialPlateDishId={plateDishId} />
      </TableSessionProvider>
    </>
  );
}
