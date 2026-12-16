import type { CallType } from "@/lib/validators/session";

export const CALL_LABEL: Record<CallType, string> = {
  ready_to_order: "Listos para pedir",
  waiter: "Hablar con un mozo",
  bill_cash: "Cuenta · Efectivo",
  bill_card: "Cuenta · Tarjeta",
  bill_qr: "Cuenta · QR / Transferencia",
  water_ice: "Agua o hielo",
  cutlery: "Cubiertos o servilletas",
};

export const CALL_STATUS: Record<string, string> = {
  pending: "Enviado",
  acknowledged: "Mozo en camino",
  resolved: "Atendido",
};

export const ORDER_STEPS = [
  { status: "pending", label: "Enviado" },
  { status: "preparing", label: "En cocina" },
  { status: "ready", label: "Listo" },
  { status: "delivered", label: "Entregado" },
] as const;

export const isActiveCall = (status: string) => status === "pending" || status === "acknowledged";
export const callGroup = (type: string) => (type.startsWith("bill_") ? "bill" : type);
