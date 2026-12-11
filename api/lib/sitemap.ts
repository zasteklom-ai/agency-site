// Сборка sitemap.xml. Роут (api/routes/seo.ts) собирает данные из БД,
// здесь — только чистая сборка XML, чтобы её можно было тестировать без БД.

export interface SitemapEntry {
  loc: string;
  // null — lastmod неизвестен, тег опускаем (фейковый «сегодня» не пишем).
  lastmod: string | null;
  changefreq: string;
  priority: string;
}

export function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map(
    (e) =>
      `  <url><loc>${escXml(e.loc)}</loc>` +
      (e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : "") +
      `<changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;
}
