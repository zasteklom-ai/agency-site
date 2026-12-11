import { Phone, Send } from "lucide-react";
import { CONTACTS } from "@/config";

// Цели Метрики навешиваются декларативно через data-ym-goal — клики ловит
// делегированный слушатель в lib/analytics.ts (без onClick-хендлеров).

function MaxIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="11" fill="#7B61FF" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">
        M
      </text>
    </svg>
  );
}

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#25D366" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.83 9.83 0 0 0 12.04 2zm0 18.03a8.1 8.1 0 0 1-4.13-1.13l-.3-.18-3.12.82.83-3.04-.2-.31a8.08 8.08 0 0 1-1.24-4.28c0-4.47 3.64-8.11 8.12-8.11 2.17 0 4.2.84 5.73 2.38a8.06 8.06 0 0 1 2.38 5.73c0 4.48-3.64 8.12-8.07 8.12zm4.45-6.07c-.24-.12-1.44-.71-1.66-.79-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.53.06-.24-.12-1.03-.38-1.96-1.21-.72-.65-1.21-1.44-1.36-1.68-.14-.24-.01-.37.11-.5.11-.11.24-.28.37-.42.12-.14.16-.24.24-.4.08-.16.04-.31-.02-.43-.06-.12-.55-1.32-.75-1.8-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.65.31-.22.24-.86.84-.86 2.05 0 1.21.88 2.37 1 2.53.12.16 1.72 2.63 4.18 3.69.58.25 1.04.4 1.4.52.59.19 1.12.16 1.54.1.47-.07 1.44-.59 1.64-1.16.2-.57.2-1.05.14-1.16-.06-.1-.22-.16-.47-.28z" />
    </svg>
  );
}

const MESSENGERS = [
  {
    key: "telegram" as const,
    label: "Telegram",
    href: CONTACTS.telegram,
    icon: <Send size={16} className="text-[#229ED9]" />,
  },
  {
    key: "max" as const,
    label: "MAX",
    href: CONTACTS.max,
    icon: <MaxIcon size={16} />,
  },
  {
    key: "whatsapp" as const,
    label: "WhatsApp",
    href: CONTACTS.whatsapp,
    icon: <WhatsAppIcon size={16} />,
  },
];

export function PhoneContact({
  variant = "header",
  className = "",
  linkClassName = "",
}: {
  variant?: "header" | "footer" | "mobile" | "card";
  className?: string;
  linkClassName?: string;
}) {
  const textColor =
    variant === "footer"
      ? "text-white/80 hover:text-[#45c1af]"
      : variant === "mobile"
        ? "text-[#45c1af]"
        : variant === "card"
          ? "text-[#1f1f1f] hover:text-[#1f7567]"
          : "text-white hover:text-[#45c1af]";

  const phoneLink = (
    <a
      href={`tel:${CONTACTS.phoneRaw}`}
      data-ym-goal="phone_click"
      data-ym-props={JSON.stringify({ placement: variant })}
      className={`whitespace-nowrap font-bold tracking-wide transition-colors ${textColor} ${
        variant === "header" || variant === "card" ? "text-[15px]" : "text-sm"
      } ${linkClassName}`}
    >
      {CONTACTS.phoneDisplay}
    </a>
  );

  const messengerLinks = (
    <div className="flex items-center gap-1.5">
      {MESSENGERS.map((m) => (
        <a
          key={m.key}
          href={m.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={m.label}
          title={m.label}
          data-ym-goal="messenger_click"
          data-ym-props={JSON.stringify({ channel: m.key, placement: variant })}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-transform hover:scale-110 hover:bg-[#1f7567]/15"
        >
          {m.icon}
        </a>
      ))}
    </div>
  );

  if (variant === "header" || variant === "card") {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <a
          href={`tel:${CONTACTS.phoneRaw}`}
          data-ym-goal="phone_click"
          data-ym-props={JSON.stringify({ placement: variant })}
          className={`flex items-center gap-2.5 ${textColor}`}
          aria-label={`Позвонить ${CONTACTS.phoneDisplay}`}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
              variant === "card"
                ? "border-[#1f7567]/40 text-[#1f7567]"
                : "border-[#45c1af]/40 text-[#45c1af]"
            }`}
          >
            <Phone size={14} />
          </span>
          <span className="flex flex-col items-start leading-none">
            <span
              className={`mb-1 text-[9px] uppercase tracking-[0.24em] ${
                variant === "card" ? "text-[#1f1f1f]/40" : "text-white/40"
              }`}
            >
              Позвоните нам
            </span>
            <span className="whitespace-nowrap text-[15px] font-bold tracking-wide">{CONTACTS.phoneDisplay}</span>
          </span>
        </a>
        {variant === "card" ? messengerLinks : null}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {phoneLink}
      {messengerLinks}
    </div>
  );
}
