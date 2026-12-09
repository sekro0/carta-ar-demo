"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/browser";

let clockOffset: Promise<number> | null = null;

/** Diferencia entre el reloj de Postgres (que fecha llamados y comandas) y el del dispositivo. */
function serverClockOffset() {
  clockOffset ??= (async () => {
    const t0 = Date.now();
    const { data, error } = await createClient().rpc("server_now");
    const t1 = Date.now();
    if (error || !data) return 0;
    return new Date(data).getTime() - (t0 + t1) / 2;
  })();
  return clockOffset;
}

/**
 * Reloj compartido para cronómetros, alineado con la hora de la base.
 * null hasta montar y calibrar: evita diferencias de hidratación y cronómetros corridos.
 */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let offset = 0;
    let alive = true;
    void serverClockOffset().then((o) => {
      offset = o;
      if (alive) setNow(Date.now() + offset);
    });
    const id = setInterval(() => setNow(Date.now() + offset), intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}

type Payload = RealtimePostgresChangesPayload<Record<string, unknown>>;

/**
 * Carga inicial + refetch completo ante cualquier cambio Realtime en `tables`,
 * al volver a la pestaña (visibilitychange) o al recuperar conexión (online).
 */
export function useLiveData<T>(
  channelName: string,
  watched: string[],
  load: (supabase: ReturnType<typeof createClient>) => Promise<T>,
  onEvent?: (table: string, payload: Payload) => void,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const loadRef = useRef(load);
  loadRef.current = load;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    const supabase = (supabaseRef.current ??= createClient());
    try {
      setData(await loadRef.current(supabase));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
    }
  }, []);

  useEffect(() => {
    const supabase = (supabaseRef.current ??= createClient());
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(refetch, 120);
    };
    let channel: ReturnType<typeof supabase.channel> | null = null;

    void (async () => {
      await supabase.realtime.setAuth();
      channel = supabase.channel(channelName);
      for (const table of watched) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, (payload: Payload) => {
          onEventRef.current?.(table, payload);
          schedule();
        });
      }
      channel.subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void refetch();
      });
    })();

    const resync = () => document.visibilityState === "visible" && void refetch();
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("online", resync);
    return () => {
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("online", resync);
      if (timer.current) clearTimeout(timer.current);
      if (channel) void supabase.removeChannel(channel);
    };
    // watched es estático por pantalla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, refetch]);

  return { data, error, connected, refetch };
}

const SOUND_KEY = "consola:sonido";

/** Alertas con Web Audio. El AudioContext se crea en el click del toggle (desbloqueo de autoplay). */
export function useAlertSound() {
  const [enabled, setEnabled] = useState(false);
  const ctx = useRef<AudioContext | null>(null);

  const ensure = useCallback(async () => {
    ctx.current ??= new AudioContext();
    if (ctx.current.state === "suspended") await ctx.current.resume();
    return ctx.current;
  }, []);

  useEffect(() => {
    // Si quedó activado de antes, se reactiva con el primer toque en la pantalla.
    if (localStorage.getItem(SOUND_KEY) !== "on") return;
    setEnabled(true);
    const unlock = () => void ensure();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [ensure]);

  const toggle = useCallback(async () => {
    const next = !enabled;
    setEnabled(next);
    localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    if (next) await ensure();
  }, [enabled, ensure]);

  const tone = useCallback(
    (freq: number, start: number, duration: number) => {
      const ac = ctx.current;
      if (!enabled || !ac || ac.state !== "running") return;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ac.currentTime + start;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    },
    [enabled],
  );

  /** Tono suave único: nuevo llamado / nueva comanda. */
  const playCall = useCallback(() => tone(880, 0, 0.35), [tone]);
  /** Doble pulso: pedido listo para retirar. */
  const playReady = useCallback(() => {
    tone(660, 0, 0.16);
    tone(990, 0.2, 0.22);
  }, [tone]);

  return { enabled, toggle, playCall, playReady };
}
