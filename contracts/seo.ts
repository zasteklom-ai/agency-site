// Центральный SEO-конфиг сайта: лимиты мета-тегов, шаблоны Title/Description
// по типам страниц, география, каноническая карточка организации (JSON-LD),
// настройки sitemap и реестр 301-редиректов.
// Менять шаблоны мета-тегов — только здесь, в разметку страниц лазить не нужно.

import { SITE_URL, CONTACTS, SOCIAL, REVIEW_LINKS } from "./site";

// Жёсткие лимиты длины: Google/Yandex показывают ~60 символов Title
// и ~160 Description; подрезка — по границе слова (см. truncateToWord).
export const SEO_LIMITS = {
  title: 60,
  description: 160,
} as const;

// География работы агентства — единый источник для шаблонов мета-тегов и JSON-LD.
// Менять под новые регионы — здесь.
export const GEO = {
  city: "Санкт-Петербург",
  region: "Ленинградская область",
  // Короткая форма для Title, где каждый символ на счету.
  short: "СПб и Ленобласти",
  full: "Санкт-Петербург и Ленинградская область",
} as const;

// Подрезка строки по границе слова с добавлением многоточия.
// Границей считаем обычный пробел и неразрывные (Intl.NumberFormat ru-RU
// форматирует цены через NBSP — резать посередине «15 000 ₽» недопустимо).
export function truncateToWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const tail = cut.match(/\s[^\s]*$/);
  const shortened = tail && tail.index ? cut.slice(0, tail.index) : cut;
  return `${shortened.trimEnd()}…`;
}

export interface MetaTags {
  title: string;
  description: string;
}

// Главная страница. Переменные: {total} — число активных объектов в каталоге.
export function buildHomeMeta(v: { total?: number } = {}): MetaTags {
  const total = v.total ?? 290;
  return {
    title: `Коттеджи посуточно в ${GEO.short} | Города Мира`,
    description: truncateToWord(
      `Аренда коттеджей посуточно в ${GEO.full}: отдых на выходные, свадьбы, баня и бассейн. ${total} проверенных домов. Подбор за 15 минут без комиссии.`,
      SEO_LIMITS.description,
    ),
  };
}

// Каталог. Переменные: {total} — число объектов в выдаче, {minPriceLabel} —
// уже отформатированная цена «от» (formatRub) или null, если выдача пустая.
export function buildCatalogMeta(v: { total: number; minPriceLabel: string | null }): MetaTags {
  const title = v.minPriceLabel
    ? `Коттеджи посуточно ${GEO.short} от ${v.minPriceLabel} | Города Мира`
    : `Каталог коттеджей посуточно в ${GEO.short} | Города Мира`;
  return {
    title: truncateToWord(title, SEO_LIMITS.title),
    description: truncateToWord(
      `${v.total > 0 ? `${v.total} проверенных коттеджей` : "Каталог коттеджей"} посуточно в ${GEO.full}${v.minPriceLabel ? ` от ${v.minPriceLabel}/сутки` : ""}. Фильтры по бане, бассейну, купели, спальням и району. Без комиссии.`,
      SEO_LIMITS.description,
    ),
  };
}

// Лендинг мероприятия / банкетной услуги (/events).
export function buildEventsMeta(): MetaTags {
  return {
    title: truncateToWord(`Мероприятия и банкетная служба за городом — Города Мира`, SEO_LIMITS.title),
    description: truncateToWord(
      `Свадьбы, юбилеи, корпоративы в загородных коттеджах ${GEO.region}. Банкетное меню от 4 800 ₽/персона: холодные закуски, салаты, горячее, обслуживание под ключ.`,
      SEO_LIMITS.description,
    ),
  };
}

// Канонический @id организации. На него ссылаются JSON-LD главной, футера
// и страниц услуг — поисковик склеивает их в одну сущность.
export const AGENCY_ORGANIZATION_ID = `${SITE_URL}/#organization`;

// Карточка организации (LocalBusiness-подтип RealEstateAgent — профиль
// агентства посуточной аренды). Часы работы — как в LEGAL.workHours.
export function buildAgencyJsonLd(opts: { priceRange?: string } = {}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": AGENCY_ORGANIZATION_ID,
    name: "Города Мира — посуточная аренда коттеджей",
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    image: `${SITE_URL}/hero-v2.jpg`,
    telephone: CONTACTS.phoneRaw,
    email: CONTACTS.email,
    ...(opts.priceRange ? { priceRange: opts.priceRange } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: GEO.city,
      addressRegion: GEO.region,
      addressCountry: "RU",
    },
    areaServed: [
      { "@type": "City", name: GEO.city },
      { "@type": "AdministrativeArea", name: GEO.region },
    ],
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "09:00",
      closes: "22:00",
    },
    sameAs: [REVIEW_LINKS.yandexMaps, REVIEW_LINKS.gis2, SOCIAL.vk, SOCIAL.telegramChannel],
  };
}

// Пути, которые всегда отдаются с meta robots "noindex, follow".
// Служебные разделы (/admin, /api/) закрыты в robots.txt — здесь не нужны.
export const NOINDEX_PATHS: ReadonlySet<string> = new Set(["/404"]);

// Реестр постоянных 301-редиректов при смене структуры URL: старый путь → новый.
// Обрабатывается в page-resolver.ts до резолва страницы. Динамическое правило
// /cottage/:id → /cottages/:slug живёт отдельно (нужен запрос к БД за slug).
export const PERMANENT_REDIRECTS: ReadonlyArray<{ from: string; to: string }> = [
  { from: "/index.html", to: "/" },
];

// Настройки sitemap.xml. lastmod статических страниц — дата последнего релиза
// (поднимать при каждом деплое), а не «сегодня»: фейковый lastmod на все URL
// поисковики игнорируют. Приоритеты: главная 1.0, карточки 0.8, информационные 0.6.
export const SITEMAP_RELEASE_DATE = "2026-12-11";

export const SITEMAP_DEFAULTS = {
  homeChangefreq: "daily",
  catalogChangefreq: "daily",
  landingChangefreq: "weekly",
  cottageChangefreq: "weekly",
  partnerChangefreq: "monthly",
  staticChangefreq: "monthly",
  homePriority: "1.0",
  catalogPriority: "0.9",
  landingPriority: "0.9",
  partnerPriority: "0.7",
  cottagePriority: "0.8",
  articlePriority: "0.6",
} as const;

// OG-изображение по умолчанию (когда страница не задала своё) и его реальный
// размер — для og:image:width/height, без которых мессенджеры previews кропают.
export const DEFAULT_OG_IMAGE = "/hero-v2.jpg";
export const DEFAULT_OG_IMAGE_SIZE = { width: 1920, height: 1280 } as const;
