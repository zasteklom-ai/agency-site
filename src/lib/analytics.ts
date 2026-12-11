import { GA4_MEASUREMENT_ID } from "@/config";
import { getMetrikaConsent, reachGoal, type MetrikaGoal } from "./metrika";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let listenerInstalled = false;
let ga4Started = false;

// Единая точка инициализации клиентской аналитики: вызывается из main.tsx.
export function initAnalytics() {
  installGoalClickTracking();
  initGa4();
  // Согласие могло быть дано раньше этой сессии — CookieConsent хранит его
  // в localStorage, поэтому при старте тоже пробуем запустить GA4.
  if (typeof window !== "undefined") {
    window.addEventListener("gm:analytics-consent", initGa4);
  }
}

// Цели на кликах навешиваются декларативно: data-ym-goal="phone_click" и
// опциональный data-ym-props='{"placement":"header"}'. Один делегированный
// слушатель на document вместо onClick-хендлеров на каждой ссылке — цели
// не срываются при рефакторинге разметки.
function installGoalClickTracking() {
  if (listenerInstalled || typeof document === "undefined") return;
  listenerInstalled = true;
  document.addEventListener("click", (event) => {
    const el = (event.target as HTMLElement | null)?.closest?.("[data-ym-goal]");
    if (!el) return;
    const goal = el.getAttribute("data-ym-goal") as MetrikaGoal | null;
    if (!goal) return;
    let params: Record<string, unknown> | undefined;
    const raw = el.getAttribute("data-ym-props");
    if (raw) {
      try {
        params = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        params = undefined; // битый JSON в атрибуте не должен ломать клик
      }
    }
    trackEvent(goal, params);
  });
}

// Отправка события в подключенные системы: Метрика (через reachGoal)
// и GA4 (через gtag), если он активирован.
export function trackEvent(goal: MetrikaGoal, params?: Record<string, unknown>) {
  reachGoal(goal, params);
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", goal, params ?? {});
  }
}

// GA4 подключается опционально: пока в config.ts пустой GA4_MEASUREMENT_ID,
// ничего не грузится. Согласие cookies — общее с Метрикой (152-ФЗ).
export function initGa4() {
  if (ga4Started || typeof window === "undefined" || !GA4_MEASUREMENT_ID) return;
  if (getMetrikaConsent() !== "accepted") return;
  ga4Started = true;

  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
  window.gtag("js", new Date());
  window.gtag("config", GA4_MEASUREMENT_ID, { anonymize_ip: true });
}
