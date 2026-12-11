import { and, eq } from "drizzle-orm";
import { cottages } from "@db/schema";
import { getDb } from "../queries/connection";
import { findLandingData } from "../queries/cottages";
import { findPartnerBySlug } from "../queries/partners";
import { LANDING_BY_SLUG } from "@contracts/landings";
import { PERMANENT_REDIRECTS } from "@contracts/seo";

export const STATIC_PUBLIC_PATHS = new Set([
  "/",
  "/catalog",
  "/events",
  "/partners",
  "/reviews",
  "/about",
  "/contacts",
  "/privacy",
  "/oferta",
]);

export type ResolvedPage =
  | { kind: "ok"; status: 200; pathname: string }
  | { kind: "redirect"; status: 301; pathname: string }
  | { kind: "not-found"; status: 404 };

const COTTAGE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,190}$/;
const LANDING_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,120}$/;

export async function resolvePublicPage(rawPathname: string): Promise<ResolvedPage> {
  const pathname =
    rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname;

  if (pathname !== rawPathname) {
    return { kind: "redirect", status: 301, pathname };
  }
  // Постоянные редиректы из SEO-конфига (старое → новое при смене структуры).
  for (const r of PERMANENT_REDIRECTS) {
    if (pathname === r.from) {
      return { kind: "redirect", status: 301, pathname: r.to };
    }
  }

  if (STATIC_PUBLIC_PATHS.has(pathname)) {
    return { kind: "ok", status: 200, pathname };
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return { kind: "ok", status: 200, pathname };
  }

  const legacyMatch = pathname.match(/^\/cottage\/(\d+)$/);
  if (legacyMatch) {
    const db = getDb();
    const [row] = await db
      .select({ slug: cottages.slug })
      .from(cottages)
      .where(and(eq(cottages.id, Number(legacyMatch[1])), eq(cottages.status, "active")));
    if (!row) return { kind: "not-found", status: 404 };
    if (row.slug) return { kind: "redirect", status: 301, pathname: `/cottages/${row.slug}` };
    return { kind: "ok", status: 200, pathname };
  }

  const slugMatch = pathname.match(/^\/cottages\/(.+)$/);
  if (slugMatch) {
    const slug = slugMatch[1];
    if (!COTTAGE_SLUG_RE.test(slug)) return { kind: "not-found", status: 404 };
    const db = getDb();
    const [row] = await db
      .select({ id: cottages.id })
      .from(cottages)
      .where(and(eq(cottages.slug, slug), eq(cottages.status, "active")));
    return row ? { kind: "ok", status: 200, pathname } : { kind: "not-found", status: 404 };
  }

  const landingMatch = pathname.match(/^\/cottages-(.+)$/);
  if (landingMatch) {
    const slug = landingMatch[1];
    if (!LANDING_SLUG_RE.test(slug) || !LANDING_BY_SLUG.has(slug)) {
      return { kind: "not-found", status: 404 };
    }
    const data = await findLandingData(slug, 1, 0);
    return data?.available ? { kind: "ok", status: 200, pathname } : { kind: "not-found", status: 404 };
  }

  const partnerMatch = pathname.match(/^\/partners\/([a-z0-9-]+)$/);
  if (partnerMatch) {
    const partner = await findPartnerBySlug(partnerMatch[1]);
    return partner ? { kind: "ok", status: 200, pathname } : { kind: "not-found", status: 404 };
  }

  return { kind: "not-found", status: 404 };
}
