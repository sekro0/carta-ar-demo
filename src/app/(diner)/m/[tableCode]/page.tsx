import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTableMenu } from "@/lib/db/menu";
import { MenuView } from "@/components/menu/MenuView";
import { MenuSkeleton } from "@/components/menu/MenuSkeleton";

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
  const arDishId = typeof query.ar === "string" ? query.ar : null;

  return (
    <>
      {/* :root para que también lo hereden drawers y modales portaleados */}
      <style>{`:root{--venue-accent:${accent}}`}</style>
      <MenuView menu={menu} initialArDishId={arDishId} />
    </>
  );
}
