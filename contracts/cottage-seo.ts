import { SEO_LIMITS, truncateToWord } from "./seo";

const TRANSLIT_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh",
  з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c",
  ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  "²": "2", "³": "3",
};

export function transliterate(input: string): string {
  return input
    .toLowerCase()
    .replace(/[а-яё²³]/g, (ch) => TRANSLIT_MAP[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function cleanCottageTitle(title: string): string {
  const cleaned = title
    .replace(/\s*ID\s+объекта\s*\d+\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Коттедж";
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

export function isGenericTitle(title: string): boolean {
  return /^(коттедж|дом|таунхаус|часть дома|\d+(-к\.|-комн\.|\+)?)(?=\s|$|[.,])/i.test(title.trim());
}

export function cleanImportedDescription(description: string | null | undefined): string | null {
  if (!description) return null;
  const cleaned = description
    .replace(/\r\n?/g, "\n")
    .replace(/^[ \t]*\?[ \t]*(?=\S)/gm, "• ")
    .replace(/([^\n])\?(?=[А-Яа-яЁёA-Za-z])/g, "$1\n• ")
    .replace(/^[ \t]*ID\s+объекта\s*\d+[ \t]*$/gim, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned || null;
}

const SPB_LOCALITIES = [
  "Зеленогорск", "Сестрорецк", "Репино", "Комарово", "Солнечное", "Ушково",
  "Красное Село", "Петергоф", "Пушкин", "Колпино", "Парголово", "Кронштадт",
  "Петро-Славянка", "Ломоносов", "Стрельна",
];

const KNOWN_LO_LOCALITIES = [
  "Рощино", "Сосново", "Токсово", "Приозерск", "Выборг", "Всеволожск",
  "Гатчина", "Тосно", "Кингисепп", "Кировск", "Матросово", "Мельниково",
  "Морье", "Сертолово", "Мурино", "Девяткино", "Бугры", "Кудрово", "Янино-1",
  "Ропша", "Дранишники", "Шапки", "Лисино", "Отрадное", "Сиверский", "Павловск",
  "Коммунар", "Никольское", "Сланцы", "Волосово", "Волхов", "Сясьстрой",
];

export function extractLocality(
  address: string | null | undefined,
  district?: string | null,
): string | null {
  const source = `${address ?? ""}, ${district ?? ""}`;
  if (!source.trim()) return null;

  for (const town of [...SPB_LOCALITIES, ...KNOWN_LO_LOCALITIES]) {
    const re = new RegExp(`(?:^|[\\s,.(])${town.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[\\s,.)])`, "i");
    if (re.test(source)) return town;
  }

  const typed = source.match(
    /(?:посёлок|поселок|пос\.?|пгт|деревня|дер\.?|село|город|г\.?|станция|ст\.?)\s+(?:при\s+железнодорожной\s+станции\s+)?([А-ЯЁ][А-Яа-яЁё-]+(?:\s+[А-ЯЁ][А-Яа-яЁё-]+)?)/u,
  );
  if (typed) {
    const candidate = typed[1].trim();
    if (!/^(коттеджный|садоводческое|некоммерческое|дачный|железнодорожной)/i.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

export interface CottageTagInput {
  title: string;
  description: string | null;
  address: string | null;
  amenities: string | null;
  beds: number | null;
  hasBanya: boolean;
  hasPool: boolean;
}

export interface CottageTags {
  nearWater: boolean;
  partyFriendly: boolean;
  kidsFriendly: boolean;
  weddingFriendly: boolean;
  gatedCommunity: boolean;
}

export function detectCottageTags(input: CottageTagInput): CottageTags {
  const text = `${input.title}\n${input.description ?? ""}`.toLowerCase();
  const address = (input.address ?? "").toLowerCase();

  const nearWater =
    /(на берегу|первая береговая|у озера|у воды|на воде|выходит к воде|свой выход к воде|пляж у дома|напротив озера)/i.test(text) ||
    /(озеро|река|залив)[^.!\n]{0,25}(?:в\s*\d+\s*м(?:етрах)?|в\s*50\s*м)/i.test(text);

  const partyNegated =
    /(нельзя шуметь|не рассматриваем.{0,30}шумн|не сдаём.{0,30}шумн|не сдается.{0,30}шумн|не подойд[её]т.{0,30}шумн|шумные компании не|запрет на шумные)/i.test(text);
  const partyFriendly =
    !partyNegated &&
    /(можно пошуметь|шумн(ая|ые|ую) компани|вечеринк|праздник до утра|без соседей|изолированн(ый|ая) участок)/i.test(text);

  const kidsFriendly =
    /(можно с детьми|с детьми|детск[а-яё]*\s+(кроватк|площадк|стульчик|домик|горк)|кроватк[а-яё]*|манеж|стульчик для кормления|батут|песочниц|игрушки)/i.test(text);

  const weddingFriendly =
    /(свадьб|выездн(ая|ой) церемони|банкетн(ый|ого) зал)/i.test(text) &&
    !/(свадьбы запрещены|без свадеб)/i.test(text);

  const gatedCommunity =
    /(коттеджн(ый|ом) пос[её]лок|(?:^|[\s,.(])кп(?:$|[\s,.)])|закрытая территория|охраняемая территория)/i.test(`${text} ${address}`);

  return { nearWater, partyFriendly, kidsFriendly, weddingFriendly, gatedCommunity };
}

export interface CottageSeoSource {
  id: number;
  title: string;
  district: string | null;
  locality?: string | null;
  address?: string | null;
  bedrooms?: number | null;
  beds?: number | null;
  totalArea?: number | null;
  price?: number | null;
  priceWeekday?: number | null;
  hasBanya?: boolean;
  hasPool?: boolean;
  hasSauna?: boolean;
}

export function buildCottageSlug(input: {
  id: number;
  title: string;
  district: string | null;
  locality?: string | null;
}): string {
  const titlePart = transliterate(cleanCottageTitle(input.title)).slice(0, 60).replace(/-+$/g, "");
  const placePart = transliterate(input.locality ?? input.district ?? "leningradskaya-oblast").slice(0, 40).replace(/-+$/g, "");
  return `${titlePart}-${placePart}-${input.id}`.replace(/-{2,}/g, "-");
}

export function cottagePath(c: { id: number; slug?: string | null }): string {
  return c.slug ? `/cottages/${c.slug}` : `/cottage/${c.id}`;
}

export function buildCottageH1(c: Pick<CottageSeoSource, "title" | "district" | "locality">): string {
  const title = cleanCottageTitle(c.title);
  const place = c.locality ?? c.district ?? "Ленинградская область";
  if (isGenericTitle(title)) {
    return `${title} — аренда посуточно, ${place}`;
  }
  return `Коттедж «${title}» — аренда посуточно, ${place}`;
}

export function formatRub(price: number): string {
  return `${new Intl.NumberFormat("ru-RU").format(price)} ₽`;
}

export function buildCottageSeoTitle(c: CottageSeoSource): string {
  const h1 = buildCottageH1(c);
  const price = c.priceWeekday ?? c.price;
  const base = `${h1} | Города Мира`;
  // Цену добавляем, только если вариант с ценой укладывается в лимит целиком;
  // иначе режем базовый вариант по границе слова.
  const withPrice = price ? `${h1} от ${formatRub(price)} | Города Мира` : null;
  return truncateToWord(withPrice && withPrice.length <= SEO_LIMITS.title ? withPrice : base, SEO_LIMITS.title);
}

export function buildCottageSeoDescription(c: CottageSeoSource): string {
  const place = c.locality ?? c.district ?? "Ленинградская область";
  const feature = c.hasPool
    ? "с бассейном"
    : c.hasBanya
      ? "с баней"
      : c.hasSauna
        ? "с сауной"
        : "для отдыха и праздников";
  const specs: string[] = [];
  if (c.bedrooms) specs.push(`${c.bedrooms} спален`);
  if (c.beds) specs.push(`до ${c.beds} гостей`);
  const price = c.priceWeekday ?? c.price;

  const rawTitle = cleanCottageTitle(c.title);
  const shortTitle = rawTitle.length > 55 ? `${rawTitle.slice(0, 52).replace(/\s+\S*$/, "")}…` : rawTitle;
  const namePart = isGenericTitle(rawTitle) ? shortTitle : `«${shortTitle}»`;
  const parts = [
    `${namePart} ${feature}: ${specs.join(", ") || "посуточная аренда"}.`,
    `Локация: ${place}.`,
    price ? `От ${formatRub(price)}/сутки.` : "",
    "Без комиссии.",
  ].filter(Boolean);

  const desc = parts.join(" ");
  // Единый лимит из SEO-конфига: подрезка строго по границе слова.
  return truncateToWord(desc, SEO_LIMITS.description);
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
