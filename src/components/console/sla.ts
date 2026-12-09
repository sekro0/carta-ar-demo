export type SlaLevel = "ok" | "warn" | "urgent";

export const WARN_AFTER_S = 120;
export const URGENT_AFTER_S = 240;

export function elapsedSeconds(since: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
}

export function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function slaLevel(seconds: number): SlaLevel {
  return seconds >= URGENT_AFTER_S ? "urgent" : seconds >= WARN_AFTER_S ? "warn" : "ok";
}

export const SLA_TEXT: Record<SlaLevel, string> = {
  ok: "text-status-ok-ink",
  warn: "text-status-warn",
  urgent: "text-status-urgent-ink",
};

export const SLA_BORDER: Record<SlaLevel, string> = {
  ok: "border-l-status-ok",
  warn: "border-l-status-warn",
  urgent: "border-l-status-urgent",
};
