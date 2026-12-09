import { NextResponse, type NextRequest } from "next/server";
import { getCookieSession } from "@/lib/db/session";
import { addToCart, isDishAvailable, listCart, removeCartItem, updateCartItem } from "@/lib/db/cart";
import { cartAddSchema, cartDeleteSchema, cartPatchSchema } from "@/lib/validators/session";
import { fail, forbiddenSession } from "@/lib/http";

const body = (request: NextRequest) => request.json().catch(() => null);
const invalid = (message = "Datos inválidos") => fail(400, "invalid_payload", message);

export async function GET() {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  return NextResponse.json({ sessionId: session.id, items: await listCart(session.id) });
}

export async function POST(request: NextRequest) {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  const parsed = cartAddSchema.safeParse(await body(request));
  if (!parsed.success) return invalid(parsed.error.issues[0]?.message);
  if (!(await isDishAvailable(parsed.data.menuItemId))) return fail(409, "dish_unavailable", "Este plato está agotado.");
  return NextResponse.json({ item: await addToCart(session.id, parsed.data) }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  const parsed = cartPatchSchema.safeParse(await body(request));
  if (!parsed.success) return invalid(parsed.error.issues[0]?.message);
  const { id, ...changes } = parsed.data;
  const item = await updateCartItem(session.id, id, changes);
  return item ? NextResponse.json({ item }) : fail(404, "not_found", "El ítem ya no está en el pedido.");
}

export async function DELETE(request: NextRequest) {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  const parsed = cartDeleteSchema.safeParse({ id: request.nextUrl.searchParams.get("id") });
  if (!parsed.success) return invalid();
  return (await removeCartItem(session.id, parsed.data.id))
    ? new NextResponse(null, { status: 204 })
    : fail(404, "not_found", "El ítem ya no está en el pedido.");
}
