import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "./connection";
import { reviews } from "@db/schema";

export interface ListReviewsInput {
  cottageId?: number;
  agencyOnly?: boolean;
  limit?: number;
}

export async function listReviews(input: ListReviewsInput) {
  const db = getDb();
  const conds = [eq(reviews.isPublished, true)];
  if (input.cottageId != null) conds.push(eq(reviews.cottageId, input.cottageId));
  if (input.agencyOnly) conds.push(isNull(reviews.cottageId));

  const rows = await db
    .select()
    .from(reviews)
    .where(and(...conds))
    .orderBy(desc(reviews.publishedAt), desc(reviews.id))
    .limit(input.limit ?? 20);

  const rated = rows.filter((r): r is typeof r & { rating: number } => r.rating != null);
  const aggregate =
    rated.length > 0
      ? {
          rating: Math.round((rated.reduce((sum, r) => sum + r.rating, 0) / rated.length) * 10) / 10,
          count: rated.length,
        }
      : null;

  return { items: rows, aggregate };
}

export interface CreateReviewInput {
  cottageId?: number | null;
  author: string;
  rating?: number | null;
  text: string;
  source: string;
  sourceUrl?: string | null;
  publishedAt: Date;
}

export async function createReview(input: CreateReviewInput) {
  const db = getDb();
  const [result] = await db.insert(reviews).values({
    cottageId: input.cottageId ?? null,
    author: input.author,
    rating: input.rating ?? null,
    text: input.text,
    source: input.source,
    sourceUrl: input.sourceUrl ?? null,
    publishedAt: input.publishedAt,
    isPublished: true,
  });
  return { ok: true as const, id: Number(result.insertId) };
}

export async function deleteReview(id: number) {
  const db = getDb();
  await db.delete(reviews).where(eq(reviews.id, id));
  return { ok: true as const };
}
