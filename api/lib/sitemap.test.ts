import { describe, expect, it } from "vitest";
import { buildSitemapXml } from "./sitemap";

describe("buildSitemapXml", () => {
  it("собирает urlset с changefreq и priority", () => {
    const xml = buildSitemapXml([
      { loc: "https://example.ru/", lastmod: "2026-12-11", changefreq: "daily", priority: "1.0" },
      { loc: "https://example.ru/cottages/dom", lastmod: "2026-12-01", changefreq: "weekly", priority: "0.8" },
    ]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<urlset xmlns=");
    expect(xml).toContain("<changefreq>daily</changefreq>");
    expect(xml).toContain("<priority>0.8</priority>");
    expect(xml.trim().endsWith("</urlset>")).toBe(true);
  });

  it("экранирует XML-спецсимволы в loc", () => {
    const xml = buildSitemapXml([
      { loc: "https://example.ru/catalog?a=1&b=<2>", lastmod: null, changefreq: "daily", priority: "0.9" },
    ]);
    expect(xml).toContain("a=1&amp;b=&lt;2&gt;");
    expect(xml).not.toContain("<2>");
  });

  it("опускает lastmod, если он неизвестен", () => {
    const xml = buildSitemapXml([
      { loc: "https://example.ru/reviews", lastmod: null, changefreq: "monthly", priority: "0.6" },
    ]);
    expect(xml).not.toContain("<lastmod>");
    expect(xml).toContain("<loc>https://example.ru/reviews</loc>");
  });
});
