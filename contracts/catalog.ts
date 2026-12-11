import { CATALOG_PAGE_SIZE } from "./site";

export type CatalogSort = "price_asc" | "price_desc" | "area_desc" | "newest";

export interface CatalogQueryInput {
  district?: string;
  search?: string;
  hasBanya?: boolean;
  hasPool?: boolean;
  hasKupel?: boolean;
  hasSauna?: boolean;
  minBeds?: number;
  minBedrooms?: number;
  maxPrice?: number;
  sort?: CatalogSort;
  limit: number;
  offset: number;
}

function positiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function parseCatalogPage(params: URLSearchParams): number {
  return positiveInt(params.get("page")) ?? 1;
}

export function parseCatalogQuery(params: URLSearchParams): CatalogQueryInput {
  const page = parseCatalogPage(params);
  const sortRaw = params.get("sort");
  const sort: CatalogSort | undefined =
    sortRaw === "price_asc" || sortRaw === "price_desc" || sortRaw === "area_desc" || sortRaw === "newest"
      ? sortRaw
      : undefined;

  return {
    district: params.get("district") || undefined,
    search: params.get("search") || undefined,
    hasBanya: params.get("banya") === "1" || undefined,
    hasPool: params.get("pool") === "1" || undefined,
    hasKupel: params.get("kupel") === "1" || undefined,
    hasSauna: params.get("sauna") === "1" || undefined,
    minBeds: positiveInt(params.get("min_beds")),
    minBedrooms: positiveInt(params.get("min_bedrooms")),
    maxPrice: positiveInt(params.get("max_price")),
    sort,
    limit: CATALOG_PAGE_SIZE,
    offset: (page - 1) * CATALOG_PAGE_SIZE,
  };
}
