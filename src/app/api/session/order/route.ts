import { NextResponse, type NextRequest } from "next/server";
import { getCookieSession } from "@/lib/db/session";
import { listOrders, placeOrder } from "@/lib/db/orders";
import { orderSchema } from "@/lib/validators/session";
import { fail, forbiddenSession } from "@/lib/http";

export async function GET() {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  return NextResponse.json({ orders: await listOrders(session.id) });
}

export async function POST(request: NextRequest) {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  const parsed = orderSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return fail(400, "invalid_payload", parsed.error.issues[0]?.message ?? "Datos inválidos");

  const result = await placeOrder(session.id, parsed.data.notes);
  if (result.ok) return NextResponse.json({ order: result.order }, { status: 201 });
  if (result.reason === "session_closed") return forbiddenSession();
  if (result.reason === "direct_ordering_disabled")
    return fail(403, "direct_ordering_disabled", "Este local toma los pedidos en mesa: llamá al mozo cuando estén listos.");
  if (result.reason === "empty_cart") return fail(409, "empty_cart", "El pedido de la mesa está vacío.");
  return fail(409, "dish_unavailable", `${result.dish ?? "Un plato"} se agotó. Quitalo para poder enviar el pedido.`);
}
