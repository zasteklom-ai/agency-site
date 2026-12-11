import { YANDEX_METRIKA_ID } from "@/config";

declare global {
  interface Window {
    ym?: (id: number, action: string, ...args: unknown[]) => void;
    __SSR_STATE__?: unknown;
  }
}

export type MetrikaGoal =
  | "form_start"
  | "form_submit"
  | "lead_submit"
  | "phone_click"
  | "messenger_click"
  | "social_click"
  | "email_click"
  | "contact_telegram"
  | "contact_max"
  | "contact_whatsapp"
  | "contact_call"
  | "calendar_range_selected"
  | "booking_dialog_open"
  | "similar_cottage_click"
  | "banquet_calc";

const CONSENT_KEY = "gm_metrika_consent";
let initialized = false;
let enabled = false;

export function getMetrikaConsent(): "accepted" | "declined" | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "accepted" || v === "declined" ? v : null;
  } catch {
    return null;
  }
}

export function setMetrikaConsent(value: "accepted" | "declined") {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Приватный режим браузера может запрещать localStorage — просто не запоминаем выбор.
  }
  if (value === "accepted") {
    initMetrika();
    // Аналитика-подписчики (GA4 в lib/analytics.ts) стартуют на это событие,
    // чтобы не было циклического импорта metrika ↔ analytics.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("gm:analytics-consent"));
    }
  } else {
    enabled = false;
  }
}

export function initMetrika() {
  if (typeof window === "undefined" || initialized || !YANDEX_METRIKA_ID) return;
  if (getMetrikaConsent() !== "accepted") return;

  initialized = true;
  enabled = true;
  const id = YANDEX_METRIKA_ID;

  const w = window as Window & { ym?: unknown; csrfu?: unknown };
  // Очередь вызовов до загрузки tag.js — официальный сниппет Метрики.
  const queue: unknown[][] = [];
  const stub = (...args: unknown[]) => {
    queue.push(args);
  };
  (stub as unknown as { a: unknown[][] }).a = queue;
  w.ym = stub;
  (w as Window & { ym: { l?: number } }).ym.l = Date.now();

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://mc.yandex.ru/metrika/tag.js";
  script.onload = () => {
    // После загрузки официальный tag.js сам подменяет window.ym и разбирает очередь.
  };
  document.head.appendChild(script);

  window.ym?.(id, "init", {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: true,
  });
}

export function metrikaHit(url: string, title?: string) {
  if (!enabled || !YANDEX_METRIKA_ID || !window.ym) return;
  window.ym(YANDEX_METRIKA_ID, "hit", url, { title });
}

export function reachGoal(goal: MetrikaGoal, params?: Record<string, unknown>) {
  if (!enabled || !YANDEX_METRIKA_ID || !window.ym) return;
  window.ym(YANDEX_METRIKA_ID, "reachGoal", goal, params);
}
