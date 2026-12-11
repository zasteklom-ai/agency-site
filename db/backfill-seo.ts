import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "../api/queries/connection";
import { cottages, reviews } from "./schema";
import {
  buildCottageSlug,
  cleanImportedDescription,
  detectCottageTags,
  extractLocality,
} from "../contracts/cottage-seo";
import { invalidateLandingIndex } from "../api/queries/cottages";
import { REVIEW_LINKS } from "../contracts/site";
import { GUEST_REVIEWS } from "../src/data/reviews";

const RU_MONTHS: Record<string, number> = {
  января: 0, февраля: 1, марта: 2, апреля: 3, мая: 4, июня: 5,
  июля: 6, августа: 7, сентября: 8, октября: 9, ноября: 10, декабря: 11,
};

function parseRuDate(value: string): Date {
  const [day, month, year] = value.trim().split(/\s+/);
  const m = RU_MONTHS[month?.toLowerCase() ?? ""];
  const d = Number(day);
  const y = Number(year);
  if (m == null || !Number.isFinite(d) || !Number.isFinite(y)) return new Date();
  return new Date(Date.UTC(y, m, d));
}

async function main() {
  const db = getDb();
  const rows = await db
    .select({
      id: cottages.id,
      slug: cottages.slug,
      title: cottages.title,
      description: cottages.description,
      address: cottages.address,
      district: cottages.district,
      amenities: cottages.amenities,
      beds: cottages.beds,
      hasBanya: cottages.hasBanya,
      hasPool: cottages.hasPool,
    })
    .from(cottages);

  let slugsSet = 0;
  let descriptionsCleaned = 0;
  let localitiesSet = 0;

  for (const row of rows) {
    const set: Partial<typeof cottages.$inferInsert> = {};
    const locality = extractLocality(row.address, row.district);
    if (locality && locality !== undefined) {
      set.locality = locality;
      localitiesSet++;
    }
    if (!row.slug) {
      set.slug = buildCottageSlug({
        id: row.id,
        title: row.title,
        district: row.district,
        locality,
      });
      slugsSet++;
    }
    const cleaned = cleanImportedDescription(row.description);
    if (cleaned !== row.description) {
      set.description = cleaned;
      descriptionsCleaned++;
    }
    const tags = detectCottageTags({
      title: row.title,
      description: cleaned,
      address: row.address,
      amenities: row.amenities,
      beds: row.beds,
      hasBanya: row.hasBanya,
      hasPool: row.hasPool,
    });
    Object.assign(set, tags);

    if (Object.keys(set).length > 0) {
      await db.update(cottages).set(set).where(eq(cottages.id, row.id));
    }
  }

  const existingReviews = await db
    .select({ author: reviews.author, publishedAt: reviews.publishedAt })
    .from(reviews)
    .where(and(eq(reviews.isPublished, true), isNull(reviews.cottageId)));
  const existingKeys = new Set(
    existingReviews.map((r) => `${r.author}|${r.publishedAt.toISOString().slice(0, 10)}`),
  );

  let reviewsAdded = 0;
  for (const r of GUEST_REVIEWS) {
    const publishedAt = parseRuDate(r.date);
    const key = `${r.author}|${publishedAt.toISOString().slice(0, 10)}`;
    if (existingKeys.has(key)) continue;
    await db.insert(reviews).values({
      cottageId: null,
      author: r.author,
      rating: null,
      text: r.text,
      source: r.source,
      sourceUrl: r.source === "2ГИС" ? REVIEW_LINKS.gis2 : REVIEW_LINKS.yandexMaps,
      publishedAt,
      isPublished: true,
    });
    reviewsAdded++;
  }

  invalidateLandingIndex();
  console.log(
    `Backfill done: ${rows.length} cottages checked, ${slugsSet} slugs set, ${localitiesSet} localities set, ${descriptionsCleaned} descriptions cleaned, ${reviewsAdded} reviews added.`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
