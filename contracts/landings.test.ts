import { describe, expect, it } from "vitest";
import { LANDING_BY_SLUG, LANDING_PAGES, fillLandingTemplate } from "./landings";

describe("реестр посадочных страниц", () => {
  it("все slug, path и H1 уникальны", () => {
    expect(new Set(LANDING_PAGES.map((l) => l.slug)).size).toBe(LANDING_PAGES.length);
    expect(new Set(LANDING_PAGES.map((l) => l.path)).size).toBe(LANDING_PAGES.length);
    expect(new Set(LANDING_PAGES.map((l) => l.h1)).size).toBe(LANDING_PAGES.length);
  });

  it("все ссылки related ведут на существующие посадочные", () => {
    for (const l of LANDING_PAGES) {
      for (const rel of l.related) {
        expect(LANDING_BY_SLUG.has(rel), `${l.slug} -> ${rel}`).toBe(true);
        expect(rel).not.toBe(l.slug);
      }
    }
  });

  it("каждая посадочная имеет содержательный текст и FAQ", () => {
    for (const l of LANDING_PAGES) {
      const introWords = l.intro.join(" ").split(/\s+/).filter(Boolean).length;
      const faqWords = l.faq
        .map((f) => `${f.question} ${f.answer}`)
        .join(" ")
        .split(/\s+/)
        .filter(Boolean).length;
      expect(introWords, `intro ${l.slug}`).toBeGreaterThanOrEqual(130);
      expect(introWords + faqWords, `intro+faq ${l.slug}`).toBeGreaterThanOrEqual(280);
      expect(l.faq.length, `faq ${l.slug}`).toBeGreaterThanOrEqual(4);
      expect(l.path).toMatch(/^\/cottages-[a-z0-9-]+$/);
    }
  });

  it("подставляет реальное число объектов и минимальную цену в мета", () => {
    const l = LANDING_BY_SLUG.get("s-banej")!;
    const title = fillLandingTemplate(l.title, { count: 120, minPrice: 8500 });
    expect(title).toContain("120 домов");
    expect(title.replace(/\u00A0/g, " ")).toContain("8 500 ₽");
    expect(title).not.toContain("{");
  });

  it("не ломает шаблон при отсутствии цены", () => {
    const title = fillLandingTemplate("Дома от {minPrice} ({count})", { count: 5, minPrice: null });
    expect(title).toBe("Дома цены по запросу (5)");
  });
});
