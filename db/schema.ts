import {
  mysqlTable,
  serial,
  varchar,
  text,
  int,
  double,
  boolean,
  timestamp,
  bigint,
  mysqlEnum,
  json,
  uniqueIndex,
  index,
} from "drizzle-orm/mysql-core";
import type { PartnerContent } from "@contracts/partners";

export const cottages = mysqlTable(
  "cottages",
  {
    id: serial("id").primaryKey(),
    externalId: varchar("external_id", { length: 64 }).notNull().unique(),
    slug: varchar("slug", { length: 191 }),
    title: varchar("title", { length: 255 }).notNull(),
    seoLead: text("seo_lead"),
    description: text("description"),
    address: varchar("address", { length: 512 }),
    district: varchar("district", { length: 128 }),
    locality: varchar("locality", { length: 128 }),
    lat: double("lat"),
    lng: double("lng"),
    bedrooms: int("bedrooms"),
    beds: int("beds"),
    totalArea: double("total_area"),
    landArea: double("land_area"),
    price: int("price"),
    hasBanya: boolean("has_banya").notNull().default(false),
    hasSauna: boolean("has_sauna").notNull().default(false),
    hasPool: boolean("has_pool").notNull().default(false),
    hasKupel: boolean("has_kupel").notNull().default(false),
    hasBilliard: boolean("has_billiard").notNull().default(false),
    hasBbq: boolean("has_bbq").notNull().default(false),
    nearWater: boolean("near_water").notNull().default(false),
    partyFriendly: boolean("party_friendly").notNull().default(false),
    kidsFriendly: boolean("kids_friendly").notNull().default(false),
    weddingFriendly: boolean("wedding_friendly").notNull().default(false),
    gatedCommunity: boolean("gated_community").notNull().default(false),
    priceWeekday: int("price_weekday"),
    priceFriday: int("price_friday"),
    priceSaturday: int("price_saturday"),
    priceWeekend: int("price_weekend"),
    priceNewyear: int("price_newyear"),
    deposit: int("deposit"),
    amenities: text("amenities"),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    icalExportToken: varchar("ical_export_token", { length: 64 }),
    icalImportAvitoUrl: varchar("ical_import_avito_url", { length: 1024 }),
    icalImportCianUrl: varchar("ical_import_cian_url", { length: 1024 }),
    videoUrl: varchar("video_url", { length: 1024 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    uniqueIndex("uq_cottages_slug").on(t.slug),
    index("idx_cottages_status_district").on(t.status, t.district),
    index("idx_cottages_status_locality").on(t.status, t.locality),
  ],
);

export const cottagePhotos = mysqlTable("cottage_photos", {
  id: serial("id").primaryKey(),
  cottageId: bigint("cottage_id", { mode: "number", unsigned: true }).notNull(),
  url: varchar("url", { length: 512 }).notNull(),
  webKey: varchar("web_key", { length: 512 }),
  thumbKey: varchar("thumb_key", { length: 512 }),
  sortOrder: int("sort_order").notNull().default(0),
  // URL фото в исходном XML-фиде — merge-ключ при повторном импорте:
  // совпал source_url → фото оставляем, новые скачиваем, пропавшие удаляем.
  sourceUrl: varchar("source_url", { length: 1024 }),
});

export const leads = mysqlTable("leads", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  cottageId: bigint("cottage_id", { mode: "number", unsigned: true }),
  checkIn: timestamp("check_in"),
  checkOut: timestamp("check_out"),
  guests: int("guests"),
  message: text("message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const consents = mysqlTable("consents", {
  id: serial("id").primaryKey(),
  leadId: bigint("lead_id", { mode: "number", unsigned: true }).references(() => leads.id, {
    onDelete: "cascade",
  }),
  subjectHash: varchar("subject_hash", { length: 64 }).notNull(),
  policyVersion: varchar("policy_version", { length: 16 }).notNull(),
  grantedAt: timestamp("granted_at").notNull().defaultNow(),
  revokedAt: timestamp("revoked_at"),
  ip: varchar("ip", { length: 45 }),
  source: varchar("source", { length: 64 }),
});

export const reviews = mysqlTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    cottageId: bigint("cottage_id", { mode: "number", unsigned: true }).references(() => cottages.id, {
      onDelete: "cascade",
    }),
    author: varchar("author", { length: 128 }).notNull(),
    rating: int("rating"),
    text: text("text").notNull(),
    source: varchar("source", { length: 64 }).notNull(),
    sourceUrl: varchar("source_url", { length: 1024 }),
    publishedAt: timestamp("published_at").notNull(),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [index("idx_reviews_cottage_published").on(t.cottageId, t.isPublished)],
);

// Брони и блокировки дат. end_date — эксклюзивный (день выезда свободен):
// бронь 10→13 занимает ночи 10, 11, 12. Это же соглашение использует RFC 5545
// (DTEND для all-day событий эксклюзивен), поэтому iCal-импорт/экспорт
// не требует пересчёта границ. Поле source критично для iCal-синхронизации:
// внешние брони (AVITO/CIAN) read-only для ручных правок и не перезатирают MANUAL.
export const bookings = mysqlTable(
  "bookings",
  {
    id: serial("id").primaryKey(),
    cottageId: bigint("cottage_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => cottages.id, { onDelete: "cascade" }),
    startDate: timestamp("start_date").notNull(),
    endDate: timestamp("end_date").notNull(),
    status: mysqlEnum("status", ["BOOKED", "BLOCKED", "AVAILABLE", "CANCELLED"])
      .notNull()
      .default("BOOKED"),
    source: mysqlEnum("source", ["MANUAL", "AVITO", "CIAN", "ICAL"])
      .notNull()
      .default("MANUAL"),
    externalUid: varchar("external_uid", { length: 128 }),
    priceOverride: int("price_override"),
    comment: varchar("comment", { length: 255 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    // Идемпотентность iCal-импорта: один внешний UID = одна строка.
    // NULL external_uid (ручные брони) в MySQL не конфликтуют по уникальному индексу.
    uniqueIndex("uq_bookings_external").on(t.cottageId, t.source, t.externalUid),
    // Индекс под запросы календаря: выборка пересечений по видимому диапазону.
    index("idx_bookings_cottage_range").on(t.cottageId, t.startDate),
  ],
);

// Партнёрские площадки (раздел «Партнёры»). Скаляры — колонки, структурные
// разделы страницы (залы, проживание, мероприятия, услуги) — один JSON-столбец
// content с типом из контрактов; валидация — zod-схемой на входе tRPC.
export const partners = mysqlTable("partners", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  name: varchar("name", { length: 191 }).notNull(),
  tagline: varchar("tagline", { length: 255 }).notNull().default(""),
  excerpt: text("excerpt").notNull(),
  location: varchar("location", { length: 191 }).notNull().default(""),
  heroImage: varchar("hero_image", { length: 512 }).notNull().default(""),
  heroAlt: varchar("hero_alt", { length: 255 }).notNull().default(""),
  cardImage: varchar("card_image", { length: 512 }).notNull().default(""),
  cardAlt: varchar("card_alt", { length: 255 }).notNull().default(""),
  metaTitle: varchar("meta_title", { length: 255 }).notNull().default(""),
  metaDescription: varchar("meta_description", { length: 512 }).notNull().default(""),
  territoryPlan: varchar("territory_plan", { length: 512 }).notNull().default(""),
  territoryPlanAlt: varchar("territory_plan_alt", { length: 255 }).notNull().default(""),
  videoUrl: varchar("video_url", { length: 1024 }),
  content: json("content").$type<PartnerContent>().notNull(),
  sortOrder: int("sort_order").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});
