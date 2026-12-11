import { Hono } from "hono";
import { asc, eq } from "drizzle-orm";
import { cottagePhotos, cottages } from "@db/schema";
import { getDb } from "../queries/connection";
import { resolveSiteUrl } from "../lib/env";
import { getCachedOg, putCachedOg, renderOgImage } from "../lib/og-image";
import { buildSitemapXml, type SitemapEntry } from "../lib/sitemap";
import { listAvailableLandings, resolvePhotoUrls } from "../queries/cottages";
import { listPublishedPartners } from "../queries/partners";
import { SITEMAP_DEFAULTS, SITEMAP_RELEASE_DATE } from "@contracts/seo";
import { log } from "../lib/logger";

export const seoRoutes = new Hono();

export const YANDEX_VERIFICATION_CODE = "408035c187a1182e";

export function buildYandexVerificationHtml(): string {
  return `<html>
    <head>
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
    </head>
    <body>Verification: ${YANDEX_VERIFICATION_CODE}</body>
</html>`;
}

// Яндекс.Вебмастер: файл верификации прав на домен в корне сайта.
seoRoutes.get(`/yandex_${YANDEX_VERIFICATION_CODE}.html`, (c) => {
  return c.body(buildYandexVerificationHtml(), 200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});

// Приоритеты: главная 1.0, каталог/лендинги 0.9, карточки 0.8, информационные 0.6.
// lastmod статики — дата релиза из SEO-конфига, а не «сегодня».
const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: "/", priority: SITEMAP_DEFAULTS.homePriority, changefreq: SITEMAP_DEFAULTS.homeChangefreq },
  { path: "/catalog", priority: SITEMAP_DEFAULTS.catalogPriority, changefreq: SITEMAP_DEFAULTS.catalogChangefreq },
  { path: "/events", priority: SITEMAP_DEFAULTS.articlePriority, changefreq: SITEMAP_DEFAULTS.staticChangefreq },
  { path: "/partners", priority: SITEMAP_DEFAULTS.partnerPriority, changefreq: SITEMAP_DEFAULTS.partnerChangefreq },
  { path: "/reviews", priority: SITEMAP_DEFAULTS.articlePriority, changefreq: SITEMAP_DEFAULTS.staticChangefreq },
  { path: "/about", priority: SITEMAP_DEFAULTS.articlePriority, changefreq: SITEMAP_DEFAULTS.staticChangefreq },
  { path: "/contacts", priority: SITEMAP_DEFAULTS.articlePriority, changefreq: SITEMAP_DEFAULTS.staticChangefreq },
  { path: "/privacy", priority: "0.2", changefreq: SITEMAP_DEFAULTS.staticChangefreq },
  { path: "/oferta", priority: "0.2", changefreq: SITEMAP_DEFAULTS.staticChangefreq },
];

let sitemapCache: { xml: string; expiresAt: number } | null = null;
const SITEMAP_TTL_MS = 5 * 60_000;

export function buildRobotsTxt(site: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /*?sort=
Disallow: /*?search=
Disallow: /*?max_price=
Disallow: /*?min_beds=
Disallow: /*?min_bedrooms=
Disallow: /*?date_from=
Disallow: /*?date_to=
Clean-param: utm_source&utm_medium&utm_campaign&utm_content&utm_term&yclid&gclid&_openstat /

User-agent: Yandex
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /*?sort=
Disallow: /*?search=
Disallow: /*?max_price=
Disallow: /*?min_beds=
Disallow: /*?min_bedrooms=
Disallow: /*?date_from=
Disallow: /*?date_to=
Clean-param: utm_source&utm_medium&utm_campaign&utm_content&utm_term&yclid&gclid&_openstat&banya&pool&kupel&sauna&district /catalog

Sitemap: ${site}/sitemap.xml
`;
}

seoRoutes.get("/sitemap.xml", async (c) => {
  if (sitemapCache && sitemapCache.expiresAt > Date.now()) {
    return c.body(sitemapCache.xml, 200, {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    });
  }

  const db = getDb();
  const [rows, partners, landings] = await Promise.all([
    db
      .select({ id: cottages.id, slug: cottages.slug, updatedAt: cottages.updatedAt })
      .from(cottages)
      .where(eq(cottages.status, "active"))
      .orderBy(asc(cottages.id)),
    listPublishedPartners(),
    listAvailableLandings(),
  ]);

  const site = resolveSiteUrl(c.req.raw);
  const entries: SitemapEntry[] = [];

  for (const p of STATIC_PAGES) {
    entries.push({
      loc: site + p.path,
      lastmod: SITEMAP_RELEASE_DATE,
      changefreq: p.changefreq,
      priority: p.priority,
    });
  }
  for (const { landing } of landings) {
    entries.push({
      loc: site + landing.path,
      lastmod: SITEMAP_RELEASE_DATE,
      changefreq: SITEMAP_DEFAULTS.landingChangefreq,
      priority: SITEMAP_DEFAULTS.landingPriority,
    });
  }
  for (const p of partners) {
    entries.push({
      loc: `${site}/partners/${p.slug}`,
      lastmod: p.updatedAt.toISOString().slice(0, 10),
      changefreq: SITEMAP_DEFAULTS.partnerChangefreq,
      priority: SITEMAP_DEFAULTS.partnerPriority,
    });
  }
  for (const r of rows) {
    const loc = r.slug ? `${site}/cottages/${r.slug}` : `${site}/cottage/${r.id}`;
    entries.push({
      loc,
      lastmod: r.updatedAt.toISOString().slice(0, 10),
      changefreq: SITEMAP_DEFAULTS.cottageChangefreq,
      priority: SITEMAP_DEFAULTS.cottagePriority,
    });
  }

  const xml = buildSitemapXml(entries);

  sitemapCache = { xml, expiresAt: Date.now() + SITEMAP_TTL_MS };
  return c.body(xml, 200, {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=300",
  });
});

seoRoutes.get("/robots.txt", (c) => {
  const site = resolveSiteUrl(c.req.raw);
  return c.body(buildRobotsTxt(site), 200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});

seoRoutes.get("/api/og/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.body(null, 404);

  const cached = getCachedOg(id);
  if (cached) {
    // Hono принимает Uint8Array<ArrayBuffer>, Buffer подтипом не является
    return c.body(new Uint8Array(cached), 200, {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=300",
    });
  }

  const db = getDb();
  const cottage = await db.query.cottages.findFirst({
    where: eq(cottages.id, id),
    with: { photos: { orderBy: asc(cottagePhotos.sortOrder), limit: 1 } },
  });
  if (!cottage) return c.body(null, 404);

  await resolvePhotoUrls([cottage]);
  const rawPhoto = cottage.photos[0]?.url ?? null;
  // В БД фото могут лежать относительными путями (/photos/...) — резолвим в абсолютный URL
  const photo =
    rawPhoto == null
      ? null
      : rawPhoto.startsWith("http")
        ? rawPhoto
        : `${resolveSiteUrl(c.req.raw)}${rawPhoto}`;

  try {
    const png = await renderOgImage({
      title: cottage.title,
      district: cottage.district,
      address: cottage.address,
      price: cottage.priceWeekday ?? cottage.price,
      bedrooms: cottage.bedrooms,
      beds: cottage.beds,
      photoUrl: photo,
    });
    putCachedOg(id, png);
    return c.body(new Uint8Array(png), 200, {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=300",
    });
  } catch (e) {
    log.error("og render failed", {
      cottageId: id,
      error: e instanceof Error ? e.message : String(e),
    });
    return c.body(null, 500);
  }
});
