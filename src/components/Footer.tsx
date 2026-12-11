import { Link } from "react-router";
import { Mail, MapPin, Send } from "lucide-react";
import { PhoneContact } from "./PhoneContact";
import { CONTACTS, LEGAL, SOCIAL } from "@/config";
import { safeJsonLd } from "@contracts/cottage-seo";
import { buildAgencyJsonLd } from "@contracts/seo";

function VkIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13.16 17.5c-5.61 0-8.84-3.86-8.97-10.32h2.82c.1 4.73 2.18 6.73 3.83 7.14V7.18h2.65v4.08c1.63-.18 3.35-2.04 3.93-4.08h2.65c-.43 2.44-2.24 4.24-3.52 4.99 1.28.6 3.34 2.17 4.12 5.33h-2.92c-.62-1.94-2.17-3.44-4.3-3.72v3.72h-.29Z" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="section-dark">
      {/* Organization/LocalBusiness на каждой странице: @id совпадает с главной —
          поисковик склеивает сущность сайта в одну. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildAgencyJsonLd()) }}
      />
      <div className="container-site grid gap-10 py-16 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden">
              <img
                src="/logo.png"
                alt="Логотип Города Мира"
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
            </span>
            <div className="font-display text-2xl font-bold text-white">
              Города <span className="text-[#45c1af]">Мира</span>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
            Посуточная аренда коттеджей в Санкт-Петербурге и Ленинградской области для отдыха, праздников, свадеб и мероприятий.
          </p>
        </div>

        <div>
          <h4 className="font-display text-lg text-[#45c1af]">Популярные подборки</h4>
          <nav className="mt-4 flex flex-col gap-2 text-sm text-white/70">
            <Link to="/catalog" className="hover:text-[#45c1af]">Каталог коттеджей</Link>
            <Link to="/cottages-na-sutki" className="hover:text-[#45c1af]">Коттедж на сутки</Link>
            <Link to="/cottages-s-banej" className="hover:text-[#45c1af]">Коттеджи с баней</Link>
            <Link to="/cottages-s-basseinom" className="hover:text-[#45c1af]">Коттеджи с бассейном</Link>
            <Link to="/cottages-na-beregu-ozera" className="hover:text-[#45c1af]">На берегу озера</Link>
            <Link to="/cottages-dlya-svadby" className="hover:text-[#45c1af]">Для свадьбы</Link>
            <Link to="/cottages-na-novyy-god" className="hover:text-[#45c1af]">На Новый год</Link>
          </nav>
        </div>

        <div>
          <h4 className="font-display text-lg text-[#45c1af]">Районы и компания</h4>
          <nav className="mt-4 flex flex-col gap-2 text-sm text-white/70">
            <Link to="/cottages-vsevolozhskiy-rayon" className="hover:text-[#45c1af]">Всеволожский район</Link>
            <Link to="/cottages-priozerskiy-rayon" className="hover:text-[#45c1af]">Приозерский район</Link>
            <Link to="/cottages-vyborgskiy-rayon" className="hover:text-[#45c1af]">Выборгский район</Link>
            <Link to="/cottages-lomonosovskiy-rayon" className="hover:text-[#45c1af]">Ломоносовский район</Link>
            <Link to="/cottages-gatchinskiy-rayon" className="hover:text-[#45c1af]">Гатчинский район</Link>
            <Link to="/partners" className="hover:text-[#45c1af]">Площадки для мероприятий</Link>
            <Link to="/reviews" className="hover:text-[#45c1af]">Отзывы</Link>
            <Link to="/about" className="hover:text-[#45c1af]">О нас</Link>
            <Link to="/contacts" className="hover:text-[#45c1af]">Контакты</Link>
          </nav>
        </div>

        <div>
          <h4 className="font-display text-lg text-[#45c1af]">Контакты</h4>
          <div className="mt-4 flex flex-col gap-3 text-sm text-white/70">
            <PhoneContact variant="footer" />
            <a href={`mailto:${CONTACTS.email}`} data-ym-goal="email_click" className="flex items-center gap-2 hover:text-[#45c1af]">
              <Mail size={15} /> {CONTACTS.email}
            </a>
            <span className="flex items-center gap-2">
              <MapPin size={15} /> Санкт-Петербург и Ленинградская область
            </span>
            <span className="text-xs text-white/50">{LEGAL.workHours}</span>
            <div className="mt-2 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4">
              <a href={SOCIAL.vk} target="_blank" rel="noopener noreferrer" data-ym-goal="social_click" data-ym-props='{"channel":"vk"}' className="flex items-center gap-2 hover:text-[#45c1af]">
                <VkIcon /> ВКонтакте
              </a>
              <a href={SOCIAL.telegramChannel} target="_blank" rel="noopener noreferrer" data-ym-goal="social_click" data-ym-props='{"channel":"telegram_channel"}' className="flex items-center gap-2 hover:text-[#45c1af]">
                <Send size={15} /> Telegram
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-6">
        <div className="container-site flex flex-col items-center gap-3 text-center text-xs text-white/40">
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link to="/privacy" className="hover:text-[#45c1af]">Политика конфиденциальности</Link>
            <Link to="/oferta" className="hover:text-[#45c1af]">Договор оферты</Link>
            <Link to="/contacts" className="hover:text-[#45c1af]">Реквизиты и контакты</Link>
          </div>
          <div>
            © {new Date().getFullYear()} {LEGAL.entityName}.{" "}
            {LEGAL.inn ? `ИНН ${LEGAL.inn}${LEGAL.ogrn ? ` · ОГРН ${LEGAL.ogrn}` : ""} · ` : ""}
            Информация на сайте не является публичной офертой (ст. 437 ГК РФ).
          </div>
        </div>
      </div>
    </footer>
  );
}
