import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getMetrikaConsent, metrikaHit, setMetrikaConsent } from "@/lib/metrika";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (getMetrikaConsent() !== null) return;
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!visible) return null;

  const choose = (value: "accepted" | "declined") => {
    setMetrikaConsent(value);
    setVisible(false);
    if (value === "accepted") {
      metrikaHit(window.location.pathname + window.location.search, document.title);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Согласие на использование cookie"
      className="fixed bottom-4 left-4 right-4 z-[70] mx-auto max-w-3xl border border-white/15 bg-[#1a1a1a] p-5 text-white shadow-2xl sm:p-6"
    >
      <p className="text-sm leading-relaxed text-white/80">
        Мы используем файлы cookie и сервис Яндекс.Метрику, чтобы анализировать посещаемость и улучшать работу сайта.
        Продолжая пользоваться сайтом или нажимая «Принять», вы соглашаетесь с{" "}
        <Link to="/privacy" className="text-[#45c1af] underline underline-offset-2">
          политикой обработки персональных данных
        </Link>
        . Вы можете отклонить необязательные cookie.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => choose("accepted")} className="btn-brand !px-6 !py-2.5 text-xs">
          Принять
        </button>
        <button
          type="button"
          onClick={() => choose("declined")}
          className="border border-white/30 px-6 py-2.5 text-xs uppercase tracking-wider text-white/80 transition-colors hover:border-[#45c1af] hover:text-white"
        >
          Отклонить
        </button>
      </div>
    </div>
  );
}
