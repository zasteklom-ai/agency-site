import { and, asc, desc, eq, gte, inArray, lte, ne, sql, type SQL } from "drizzle-orm";
import { getDb } from "./connection";
import { cottagePhotos, cottages } from "@db/schema";
import { fileStorage } from "../lib/file-storage";
import {
  LANDING_BY_SLUG,
  LANDING_PAGES,
  MIN_LANDING_OBJECTS,
  type LandingFilters,
  type LandingPage,
} from "@contracts/landings";

export type CottagePhotoResolved = typeof cottagePhotos.$inferSelect & {
  webUrl?: string;
  thumbUrl?: string;
};

type PhotoRow = CottagePhotoResolved;
type Photos = PhotoRow[];

function resolveStorageRef(ref: string | null | undefined, map: Map<string, string>): string | undefined {
  if (!ref) return undefined;
  if (ref.startsWith("storage://")) return map.get(ref.slice(10));
  return ref;
}

type ResolvedRow<T extends { photos: Photos }> = Omit<T, "photos"> & {
  photos: CottagePhotoResolved[];
};

// Ключи storage:// резолвим при каждом запросе: у платформенного хранилища
// presigned URL живёт ~10 минут, локальный бэкенд отдаёт постоянный /api/files/…
async function resolvePhotoUrls<T extends { photos: Photos }>(rows: T[]): Promise<ResolvedRow<T>[]> {
  const keys = new Set<string>();
  const collect = (ref?: string | null) => {
    if (ref?.startsWith("storage://")) keys.add(ref.slice(10));
  };
  for (const r of rows)
    for (const p of r.photos) {
      collect(p.url);
      collect(p.webKey);
      collect(p.thumbKey);
    }
  if (keys.size === 0) return rows as ResolvedRow<T>[];

  const { urls } = await fileStorage.getPresignedUrls({ keys: [...keys] });
  const map = new Map<string, string>();
  for (const u of urls) map.set(u.key, u.url);

  for (const r of rows)
    for (const p of r.photos) {
      const fresh = resolveStorageRef(p.url, map);
      if (fresh) p.url = fresh;
      p.webUrl = resolveStorageRef(p.webKey, map);
      p.thumbUrl = resolveStorageRef(p.thumbKey, map);
    }
  return rows as ResolvedRow<T>[];
}

export { resolvePhotoUrls };

export interface CottageFilters {
  district?: string;
  districts?: string[];
  locality?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  minBeds?: number;
  maxBeds?: number;
  minArea?: number;
  hasBanya?: boolean;
  hasPool?: boolean;
  hasKupel?: boolean;
  hasSauna?: boolean;
  hasBilliard?: boolean;
  hasBbq?: boolean;
  nearWater?: boolean;
  partyFriendly?: boolean;
  kidsFriendly?: boolean;
  weddingFriendly?: boolean;
  gatedCommunity?: boolean;
  excludeId?: number;
  search?: string;
  sort?: "price_asc" | "price_desc" | "area_desc" | "newest";
  limit?: number;
  offset?: number;
}

export function buildCottageConditions(f: CottageFilters): SQL[] {
  const conds: SQL[] = [eq(cottages.status, "active")];

  if (f.district) conds.push(eq(cottages.district, f.district));
  if (f.districts && f.districts.length > 0) conds.push(inArray(cottages.district, f.districts));
  if (f.locality) conds.push(eq(cottages.locality, f.locality));
  if (f.minPrice != null) conds.push(gte(cottages.price, f.minPrice));
  if (f.maxPrice != null) conds.push(lte(cottages.price, f.maxPrice));
  if (f.minBedrooms != null) conds.push(gte(cottages.bedrooms, f.minBedrooms));
  if (f.minBeds != null) conds.push(gte(cottages.beds, f.minBeds));
  if (f.maxBeds != null) conds.push(lte(cottages.beds, f.maxBeds));
  if (f.minArea != null) conds.push(gte(cottages.totalArea, f.minArea));
  if (f.hasBanya) conds.push(eq(cottages.hasBanya, true));
  if (f.hasPool) conds.push(eq(cottages.hasPool, true));
  if (f.hasKupel) conds.push(eq(cottages.hasKupel, true));
  if (f.hasSauna) conds.push(eq(cottages.hasSauna, true));
  if (f.hasBilliard) conds.push(eq(cottages.hasBilliard, true));
  if (f.hasBbq) conds.push(eq(cottages.hasBbq, true));
  if (f.nearWater) conds.push(eq(cottages.nearWater, true));
  if (f.partyFriendly) conds.push(eq(cottages.partyFriendly, true));
  if (f.kidsFriendly) conds.push(eq(cottages.kidsFriendly, true));
  if (f.weddingFriendly) conds.push(eq(cottages.weddingFriendly, true));
  if (f.gatedCommunity) conds.push(eq(cottages.gatedCommunity, true));
  if (f.excludeId != null) conds.push(ne(cottages.id, f.excludeId));
  if (f.search) {
    conds.push(
      sql`(${cottages.title} LIKE ${"%" + f.search + "%"} OR ${cottages.address} LIKE ${"%" + f.search + "%"} OR ${cottages.description} LIKE ${"%" + f.search + "%"})`,
    );
  }
  return conds;
}

function buildOrder(sort: CottageFilters["sort"]) {
  const effectivePrice = sql`COALESCE(${cottages.priceWeekday}, ${cottages.price})`;
  switch (sort) {
    case "price_asc":
      return [sql`${effectivePrice} IS NULL`, asc(effectivePrice), asc(cottages.id)];
    case "price_desc":
      return [sql`${effectivePrice} IS NULL`, desc(effectivePrice), desc(cottages.id)];
    case "area_desc":
      return [sql`${cottages.totalArea} IS NULL`, desc(cottages.totalArea), desc(cottages.id)];
    default:
      return [desc(cottages.id)];
  }
}

export async function findCottages(f: CottageFilters) {
  const db = getDb();
  const conds = buildCottageConditions(f);
  const where = and(...conds);

  const rows = await db.query.cottages.findMany({
    where,
    // Карточке каталога нужна только обложка — не тянем до 100 фото на объект
    with: { photos: { orderBy: (p, { asc: a }) => [a(p.sortOrder)], limit: 1 } },
    orderBy: buildOrder(f.sort),
    limit: f.limit ?? 24,
    offset: f.offset ?? 0,
  });
  await resolvePhotoUrls(rows);

  const [countRow] = await db
    .select({
      count: sql<number>`count(*)`,
      minPrice: sql<number | null>`min(coalesce(${cottages.priceWeekday}, ${cottages.price}))`,
    })
    .from(cottages)
    .where(where);

  return {
    items: rows,
    total: Number(countRow?.count ?? 0),
    minPrice: countRow?.minPrice != null ? Number(countRow.minPrice) : null,
  };
}

export async function findCottageById(id: number) {
  const db = getDb();
  const row = await db.query.cottages.findFirst({
    where: eq(cottages.id, id),
    with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)] } },
  });
  if (!row) return row;
  const [resolved] = await resolvePhotoUrls([row]);
  return resolved;
}

export async function findCottageBySlug(slug: string) {
  const db = getDb();
  const row = await db.query.cottages.findFirst({
    where: and(eq(cottages.slug, slug), eq(cottages.status, "active")),
    with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)] } },
  });
  if (!row) return row;
  const [resolved] = await resolvePhotoUrls([row]);
  return resolved;
}

export async function findFeaturedCottages(limit = 6) {
  const db = getDb();
  const rows = await db.query.cottages.findMany({
    where: eq(cottages.status, "active"),
    with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)], limit: 1 } },
    orderBy: [desc(cottages.price)],
    limit,
  });
  await resolvePhotoUrls(rows);
  return rows;
}

export async function findDistricts() {
  const db = getDb();
  const rows = await db
    .selectDistinct({ district: cottages.district })
    .from(cottages)
    .where(eq(cottages.status, "active"));
  return rows.map((r) => r.district).filter(Boolean) as string[];
}

export async function findSimilarCottages(cottageId: number, limit = 6) {
  const db = getDb();
  const target = await db.query.cottages.findFirst({
    where: and(eq(cottages.id, cottageId), eq(cottages.status, "active")),
    columns: { id: true, district: true, locality: true },
  });
  if (!target) return [];

  const primary = target.district
    ? await db.query.cottages.findMany({
        where: and(
          eq(cottages.status, "active"),
          eq(cottages.district, target.district),
          ne(cottages.id, cottageId),
        ),
        with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)], limit: 1 } },
        orderBy: target.locality
          ? [sql`CASE WHEN ${cottages.locality} = ${target.locality} THEN 0 ELSE 1 END`, desc(cottages.id)]
          : [desc(cottages.id)],
        limit,
      })
    : [];

  const combined = primary;
  if (combined.length < limit) {
    const seen = new Set(combined.map((c) => c.id));
    const filler = await db.query.cottages.findMany({
      where: and(eq(cottages.status, "active"), ne(cottages.id, cottageId)),
      with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)], limit: 1 } },
      orderBy: [desc(cottages.id)],
      limit: limit + seen.size,
    });
    for (const row of filler) {
      if (combined.length >= limit) break;
      if (!seen.has(row.id)) combined.push(row);
    }
  }

  await resolvePhotoUrls(combined);
  return combined;
}

interface LandingIndexRow {
  id: number;
  district: string | null;
  locality: string | null;
  beds: number | null;
  hasBanya: boolean;
  hasSauna: boolean;
  hasPool: boolean;
  hasKupel: boolean;
  hasBilliard: boolean;
  hasBbq: boolean;
  nearWater: boolean;
  partyFriendly: boolean;
  kidsFriendly: boolean;
  weddingFriendly: boolean;
  gatedCommunity: boolean;
  effectivePrice: number | null;
}

let landingIndexCache: { rows: LandingIndexRow[]; expiresAt: number } | null = null;
const LANDING_INDEX_TTL_MS = 2 * 60_000;

async function getActiveLandingIndex(): Promise<LandingIndexRow[]> {
  if (landingIndexCache && landingIndexCache.expiresAt > Date.now()) {
    return landingIndexCache.rows;
  }
  const db = getDb();
  const rows = await db
    .select({
      id: cottages.id,
      district: cottages.district,
      locality: cottages.locality,
      beds: cottages.beds,
      hasBanya: cottages.hasBanya,
      hasSauna: cottages.hasSauna,
      hasPool: cottages.hasPool,
      hasKupel: cottages.hasKupel,
      hasBilliard: cottages.hasBilliard,
      hasBbq: cottages.hasBbq,
      nearWater: cottages.nearWater,
      partyFriendly: cottages.partyFriendly,
      kidsFriendly: cottages.kidsFriendly,
      weddingFriendly: cottages.weddingFriendly,
      gatedCommunity: cottages.gatedCommunity,
      effectivePrice: sql<number | null>`coalesce(${cottages.priceWeekday}, ${cottages.price})`,
    })
    .from(cottages)
    .where(eq(cottages.status, "active"));
  landingIndexCache = {
    rows: rows.map((r) => ({ ...r, effectivePrice: r.effectivePrice != null ? Number(r.effectivePrice) : null })),
    expiresAt: Date.now() + LANDING_INDEX_TTL_MS,
  };
  return landingIndexCache.rows;
}

export function invalidateLandingIndex() {
  landingIndexCache = null;
}

export function matchesLandingFilters(row: LandingIndexRow, f: LandingFilters): boolean {
  if (f.district && row.district !== f.district) return false;
  if (f.districts && (!row.district || !f.districts.includes(row.district))) return false;
  if (f.locality && row.locality !== f.locality) return false;
  if (f.minBeds != null && (row.beds == null || row.beds < f.minBeds)) return false;
  if (f.maxBeds != null && (row.beds == null || row.beds > f.maxBeds)) return false;
  if (f.hasBanya && !row.hasBanya) return false;
  if (f.hasSauna && !row.hasSauna) return false;
  if (f.hasPool && !row.hasPool) return false;
  if (f.hasKupel && !row.hasKupel) return false;
  if (f.hasBilliard && !row.hasBilliard) return false;
  if (f.hasBbq && !row.hasBbq) return false;
  if (f.nearWater && !row.nearWater) return false;
  if (f.partyFriendly && !row.partyFriendly) return false;
  if (f.kidsFriendly && !row.kidsFriendly) return false;
  if (f.weddingFriendly && !row.weddingFriendly) return false;
  if (f.gatedCommunity && !row.gatedCommunity) return false;
  return true;
}

export async function listAvailableLandings(): Promise<{ landing: LandingPage; count: number; minPrice: number | null }[]> {
  const rows = await getActiveLandingIndex();
  const out: { landing: LandingPage; count: number; minPrice: number | null }[] = [];
  for (const landing of LANDING_PAGES) {
    const matched = rows.filter((r) => matchesLandingFilters(r, landing.filters));
    if (matched.length < MIN_LANDING_OBJECTS) continue;
    const prices = matched.map((r) => r.effectivePrice).filter((p): p is number => p != null && p > 0);
    out.push({
      landing,
      count: matched.length,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
    });
  }
  return out;
}

export async function findLandingData(slug: string, limit = 24, offset = 0) {
  const landing = LANDING_BY_SLUG.get(slug);
  if (!landing) return null;

  const rows = await getActiveLandingIndex();
  const matched = rows.filter((r) => matchesLandingFilters(r, landing.filters));
  const prices = matched.map((r) => r.effectivePrice).filter((p): p is number => p != null && p > 0);
  const bedsList = matched.map((r) => r.beds).filter((b): b is number => b != null && b > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;

  if (matched.length < MIN_LANDING_OBJECTS) {
    return {
      landing,
      available: false as const,
      items: [],
      total: matched.length,
      minPrice,
      maxPrice,
      mapPoints: [],
      summary: null,
    };
  }

  const ordered = [...matched];
  switch (landing.filters.sort) {
    case "price_asc":
      ordered.sort((a, b) => (a.effectivePrice ?? Infinity) - (b.effectivePrice ?? Infinity) || a.id - b.id);
      break;
    case "price_desc":
      ordered.sort((a, b) => (b.effectivePrice ?? -1) - (a.effectivePrice ?? -1) || b.id - a.id);
      break;
    default:
      ordered.sort((a, b) => b.id - a.id);
  }

  const pageIds = ordered.slice(offset, offset + limit).map((r) => r.id);
  const db = getDb();
  const items =
    pageIds.length > 0
      ? await db.query.cottages.findMany({
          where: inArray(cottages.id, pageIds),
          with: { photos: { orderBy: (p, { asc }) => [asc(p.sortOrder)], limit: 1 } },
        })
      : [];
  const byId = new Map(items.map((c) => [c.id, c]));
  const orderedItems = pageIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  await resolvePhotoUrls(orderedItems);

  const mapPoints = await db
    .select({
      id: cottages.id,
      slug: cottages.slug,
      title: cottages.title,
      lat: cottages.lat,
      lng: cottages.lng,
      price: sql<number | null>`coalesce(${cottages.priceWeekday}, ${cottages.price})`,
    })
    .from(cottages)
    .where(and(...buildCottageConditions(landing.filters), sql`${cottages.lat} IS NOT NULL`, sql`${cottages.lng} IS NOT NULL`))
    .limit(200);

  return {
    landing,
    available: true as const,
    items: orderedItems,
    total: matched.length,
    minPrice,
    maxPrice,
    mapPoints: mapPoints.map((p) => ({ ...p, price: p.price != null ? Number(p.price) : null })),
    summary: {
      withBanya: matched.filter((r) => r.hasBanya).length,
      withPool: matched.filter((r) => r.hasPool).length,
      withKupel: matched.filter((r) => r.hasKupel).length,
      withBbq: matched.filter((r) => r.hasBbq).length,
      minBeds: bedsList.length > 0 ? Math.min(...bedsList) : null,
      maxBeds: bedsList.length > 0 ? Math.max(...bedsList) : null,
    },
  };
}
