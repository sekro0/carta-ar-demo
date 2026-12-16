"use client";

import { createContext, useContext, useState } from "react";
import { createStore, useStore } from "zustand";
import type { CartItem } from "@/lib/db/cart";
import type { ServiceCall } from "@/lib/db/calls";
import type { TableOrder } from "@/lib/db/orders";
import type { CallType } from "@/lib/validators/session";

export type SessionInit = {
  tableCode: string;
  isOpen: boolean;
  pinRequired: boolean;
  /** Salón asistido: el carrito es "Mi selección" y se llama al mozo en vez de enviar a cocina. */
  assisted: boolean;
  sessionId: string | null;
  items: CartItem[];
  orders: TableOrder[];
  calls: ServiceCall[];
};

type ApiError = { error: string; message: string };
export type Result<T = void> = { ok: true; data: T } | { ok: false; status: number; error: ApiError };

type State = SessionInit & {
  alias: string | null;
  cartOpen: boolean;
  tableTab: "cart" | "orders";
  pinOpen: boolean;
  callOpen: boolean;
};

type Actions = {
  set: (patch: Partial<State>) => void;
  upsert: (item: CartItem) => void;
  remove: (id: string) => void;
  /** La mesa se cerró o la sesión cambió: este dispositivo queda en solo lectura. */
  lose: (isOpen: boolean) => void;
  ensureAlias: () => string;
  join: (pin?: string) => Promise<Result<{ sessionId: string }>>;
  refresh: () => Promise<void>;
  add: (input: { menuItemId: string; quantity: number; notes?: string }) => Promise<Result>;
  patch: (id: string, changes: { quantity?: number; notes?: string | null }) => Promise<Result>;
  del: (id: string) => Promise<Result>;
  refreshOrders: () => Promise<void>;
  refreshCalls: () => Promise<void>;
  setOrderStatus: (id: string, status: string) => void;
  upsertCall: (call: ServiceCall) => void;
  sendOrder: () => Promise<Result>;
  callWaiter: (type: CallType) => Promise<Result<{ call: ServiceCall; created: boolean }>>;
};

export type TableSessionStore = ReturnType<typeof createTableSessionStore>;

const aliasKey = (code: string) => `carta:alias:${code}`;

async function call<T>(url: string, init?: RequestInit): Promise<Result<T>> {
  try {
    const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
    if (res.status === 204) return { ok: true, data: undefined as T };
    const json = await res.json();
    return res.ok ? { ok: true, data: json as T } : { ok: false, status: res.status, error: json as ApiError };
  } catch {
    return { ok: false, status: 0, error: { error: "network", message: "Sin conexión. Probá de nuevo." } };
  }
}

export function createTableSessionStore(init: SessionInit) {
  return createStore<State & Actions>()((set, get) => {
    // 403 en cualquier mutación = la sesión ya no está abierta para este dispositivo.
    const guard = <T,>(r: Result<T>): Result<T> => {
      if (!r.ok && r.status === 403) set({ sessionId: null, items: [], orders: [], calls: [] });
      return r;
    };

    return {
      ...init,
      alias: null,
      cartOpen: false,
      tableTab: "cart",
      pinOpen: false,
      callOpen: false,

      set: (patch) => set(patch),
      upsert: (item) =>
        set((s) => ({
          items: s.items.some((i) => i.id === item.id)
            ? s.items.map((i) => (i.id === item.id ? item : i))
            : [...s.items, item],
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      lose: (isOpen) =>
        set({ isOpen, sessionId: null, items: [], orders: [], calls: [], cartOpen: false, callOpen: false }),

      ensureAlias: () => {
        const { alias, items, tableCode } = get();
        if (alias) return alias;
        const taken = new Set(items.map((i) => i.added_by));
        let n = taken.size + 1;
        while (taken.has(`Comensal ${n}`)) n++;
        const next = `Comensal ${n}`;
        localStorage.setItem(aliasKey(tableCode), next);
        set({ alias: next });
        return next;
      },

      join: async (pin) => {
        const r = await call<{ sessionId: string }>(`/api/table/${get().tableCode}/join`, {
          method: "POST",
          body: JSON.stringify(pin ? { pin } : {}),
        });
        if (r.ok) {
          set({ sessionId: r.data.sessionId, pinOpen: false });
          await Promise.all([get().refresh(), get().refreshOrders(), get().refreshCalls()]);
        } else if (r.status === 403) {
          get().lose(false);
        }
        return r;
      },

      refresh: async () => {
        const r = guard(await call<{ sessionId: string; items: CartItem[] }>("/api/session/cart"));
        if (r.ok) set({ sessionId: r.data.sessionId, items: r.data.items });
      },

      add: async (input) => {
        const r = guard(
          await call<{ item: CartItem }>("/api/session/cart", {
            method: "POST",
            body: JSON.stringify({ ...input, addedBy: get().ensureAlias() }),
          }),
        );
        if (!r.ok) return r;
        get().upsert(r.data.item);
        return { ok: true, data: undefined };
      },

      patch: async (id, changes) => {
        const r = guard(
          await call<{ item: CartItem }>("/api/session/cart", { method: "PATCH", body: JSON.stringify({ id, ...changes }) }),
        );
        if (!r.ok) return r;
        get().upsert(r.data.item);
        return { ok: true, data: undefined };
      },

      del: async (id) => {
        const r = guard(await call<void>(`/api/session/cart?id=${id}`, { method: "DELETE" }));
        if (r.ok || r.status === 404) get().remove(id);
        return r;
      },

      refreshOrders: async () => {
        const r = guard(await call<{ orders: TableOrder[] }>("/api/session/order"));
        if (r.ok) set({ orders: r.data.orders });
      },

      refreshCalls: async () => {
        const r = guard(await call<{ calls: ServiceCall[] }>("/api/session/call"));
        if (r.ok) set({ calls: r.data.calls });
      },

      setOrderStatus: (id, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })),

      upsertCall: (c) =>
        set((s) => ({
          calls: s.calls.some((x) => x.id === c.id) ? s.calls.map((x) => (x.id === c.id ? c : x)) : [c, ...s.calls],
        })),

      sendOrder: async () => {
        const r = guard(await call<{ order: { id: string } }>("/api/session/order", { method: "POST", body: "{}" }));
        if (!r.ok) return r;
        set({ items: [], tableTab: "orders" });
        await get().refreshOrders();
        return { ok: true, data: undefined };
      },

      callWaiter: async (type) => {
        const r = guard(
          await call<{ call: ServiceCall; created: boolean }>("/api/session/call", {
            method: "POST",
            body: JSON.stringify({ type }),
          }),
        );
        if (r.ok) get().upsertCall(r.data.call);
        return r;
      },
    };
  });
}

export function readStoredAlias(code: string) {
  return localStorage.getItem(aliasKey(code));
}

export function storeAlias(code: string, alias: string) {
  localStorage.setItem(aliasKey(code), alias);
}

const Ctx = createContext<TableSessionStore | null>(null);

export function TableSessionProvider({ init, children }: { init: SessionInit; children: React.ReactNode }) {
  const [store] = useState(() => createTableSessionStore(init));
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useTableSession<T>(selector: (s: State & Actions) => T): T {
  const store = useContext(Ctx);
  if (!store) throw new Error("useTableSession fuera de TableSessionProvider");
  return useStore(store, selector);
}
