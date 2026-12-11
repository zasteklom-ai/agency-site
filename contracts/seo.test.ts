import { describe, expect, it } from "vitest";
import {
  AGENCY_ORGANIZATION_ID,
  buildAgencyJsonLd,
  buildCatalogMeta,
  buildEventsMeta,
  buildHomeMeta,
  GEO,
  NOINDEX_PATHS,
  PERMANENT_REDIRECTS,
  SEO_LIMITS,
  SITEMAP_DEFAULTS,
  truncateToWord,
} from "./seo";
import { CONTACTS } from "./site";

describe("SEO_LIMITS", () => {
  it("title — 60, description — 160", () => {
    expect(SEO_LIMITS.title).toBe(60);
    expect(SEO_LIMITS.description).toBe(160);
  });
});

describe("truncateToWord", () => {
  it("короткую строку не трогает", () => {
    expect(truncateToWord("Коттеджи посуточно", 60)).toBe("Коттеджи посуточно");
    expect(truncateToWord("", 60)).toBe("");
  });

  it("подрезает по границе слова и добавляет многоточие", () => {
    const result = truncateToWord("Аренда коттеджей посуточно в Санкт-Петербурге и Ленинградской области для праздников", 60);
    expect(result.endsWith("…")).toBe(true);
    // +1 — само многоточие; слово не дорезано
    expect(result.length).toBeLessThanOrEqual(61);
    const sourceWords = "Аренда коттеджей посуточно в Санкт-Петербурге и Ленинградской области для праздников".split(" ");
    const keptWords = result.replace(/…$/, "").split(" ");
    expect(sourceWords.slice(0, keptWords.length).join(" ")).toBe(result.replace(/…$/, ""));
  });

  it("не дорезает слово, пересекаемое лимитом", () => {
    // лимит падает посередине "bbb"
    expect(truncateToWord("aaa bbb ccc", 6)).toBe("aaa…");
    // лимит ровно на пробеле
    expect(truncateToWord("aaa bbb ccc", 8)).toBe("aaa bbb…");
  });

  it("строка без пробелов режется жёстко", () => {
    expect(truncateToWord("Слово", 4)).toBe("Слов…");
  });

  it("схлопывает множественные пробелы", () => {
    expect(truncateToWord("aaa   bbb", 60)).toBe("aaa bbb");
  });
});

describe("мета-шаблоны страниц", () => {
  it("главная укладывается в лимиты и содержит бренд", () => {
    const meta = buildHomeMeta({ total: 473 });
    expect(meta.title.length).toBeLessThanOrEqual(SEO_LIMITS.title + 1);
    expect(meta.description.length).toBeLessThanOrEqual(SEO_LIMITS.description + 1);
    expect(meta.title).toContain("Города Мира");
    expect(meta.description).toContain("473 проверенных домов");
  });

  it("каталог с ценой: цена в Title, fallback без цены", () => {
    const withPrice = buildCatalogMeta({ total: 473, minPriceLabel: "5 000 ₽" });
    expect(withPrice.title).toContain("5 000 ₽");
    expect(withPrice.title.length).toBeLessThanOrEqual(SEO_LIMITS.title + 1);
    expect(withPrice.description).toContain("473 проверенных коттеджей");

    const empty = buildCatalogMeta({ total: 0, minPriceLabel: null });
    expect(empty.title).toContain("Каталог коттеджей");
    expect(empty.description.length).toBeLessThanOrEqual(SEO_LIMITS.description + 1);
  });

  it("мероприятия: банкетная тематика в Title и Description", () => {
    const meta = buildEventsMeta();
    expect(meta.title).toContain("банкет");
    expect(meta.description).toContain("Банкетное меню");
    expect(meta.title.length).toBeLessThanOrEqual(SEO_LIMITS.title + 1);
    expect(meta.description.length).toBeLessThanOrEqual(SEO_LIMITS.description + 1);
  });
});

describe("buildAgencyJsonLd", () => {
  it("стабильный @id и тип RealEstateAgent", () => {
    const jsonLd = buildAgencyJsonLd();
    expect(jsonLd["@id"]).toBe(AGENCY_ORGANIZATION_ID);
    expect(jsonLd["@type"]).toBe("RealEstateAgent");
    expect(jsonLd["telephone"]).toBe(CONTACTS.phoneRaw);
  });

  it("priceRange только при явной передаче", () => {
    expect(buildAgencyJsonLd()).not.toHaveProperty("priceRange");
    expect(buildAgencyJsonLd({ priceRange: "от 3000 RUB" })).toHaveProperty("priceRange", "от 3000 RUB");
  });
});

describe("SEO-конфиги", () => {
  it("география — СПб и Ленобласть", () => {
    expect(GEO.city).toBe("Санкт-Петербург");
    expect(GEO.region).toContain("Ленинградская");
  });

  it("noindex-пути содержат /404", () => {
    expect(NOINDEX_PATHS.has("/404")).toBe(true);
  });

  it("редиректы валидны: нет петель и дублей from", () => {
    const froms = PERMANENT_REDIRECTS.map((r) => r.from);
    expect(new Set(froms).size).toBe(froms.length);
    for (const r of PERMANENT_REDIRECTS) {
      expect(r.from.startsWith("/")).toBe(true);
      expect(r.to.startsWith("/")).toBe(true);
      expect(r.from).not.toBe(r.to);
    }
  });

  it("sitemap: приоритеты главная 1.0 / карточки 0.8 / информационные 0.6", () => {
    expect(SITEMAP_DEFAULTS.homePriority).toBe("1.0");
    expect(SITEMAP_DEFAULTS.cottagePriority).toBe("0.8");
    expect(SITEMAP_DEFAULTS.articlePriority).toBe("0.6");
    expect(SITEMAP_DEFAULTS.cottageChangefreq).toBe("weekly");
  });
});
