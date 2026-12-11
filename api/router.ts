import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { createRouter, publicQuery, protectedProcedure } from "./middleware";
import {
  findCottages,
  findCottageById,
  findCottageBySlug,
  findFeaturedCottages,
  findDistricts,
  findSimilarCottages,
  findLandingData,
  listAvailableLandings,
  invalidateLandingIndex,
  resolvePhotoUrls,
} from "./queries/cottages";
import { createLeadWithConsent } from "./queries/leads";
import { createReview, deleteReview, listReviews } from "./queries/reviews";
import {
  buildCottageSlug,
  cleanImportedDescription,
  detectCottageTags,
  extractLocality,
} from "@contracts/cottage-seo";
import {
  cancelRange,
  listBookingsByProperty,
  upsertBooking,
} from "./queries/bookings";
import { getDb } from "./queries/connection";
import { cottages, cottagePhotos } from "@db/schema";
import { fileStorage } from "./lib/file-storage";
import { assertValidImageBytes, buildWebpVariants } from "./lib/image-variants";
import { clientIp, rateLimit } from "./lib/ratelimit";
import { resolveSiteUrl } from "./lib/env";
import { syncCottageIcal } from "./lib/ical-sync";
import { decodeFeedXml, fetchFeedByUrl, planFeedImport, importFeed } from "./lib/feed-import";
import { parseVkVideoUrl } from "@contracts/vk-video";
import { partnerInputSchema } from "@contracts/partners";
import {
  listPublishedPartners,
  findPartnerBySlug,
  listAllPartners,
  findPartnerById,
  createPartner,
  updatePartner,
  setPartnerPublished,
  deletePartner,
} from "./queries/partners";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "goroda-mira-admin";

const icalUrl = z
  .string()
  .trim()
  .max(1024)
  .refine((u) => u.startsWith("https://") || u.startsWith("http://"), {
    message: "URL должен начинаться с http(s)://",
  });

// Ссылка на видео VK Видео: принимаем пустую или валидную ссылку на видео
const vkVideoUrl = z
  .string()
  .trim()
  .max(1024)
  .refine((u) => u === "" || parseVkVideoUrl(u) !== null, {
    message:
      "Непонятная ссылка на видео. Пример: https://vkvideo.ru/video-123456_789",
  });

// Источник XML-фида: файл (base64) или URL — ровно один
const feedSourceSchema = z
  .object({
    xmlBase64: z.string().min(1).max(25_000_000).optional(),
    feedUrl: z
      .string()
      .trim()
      .max(1024)
      .refine((u) => u.startsWith("https://") || u.startsWith("http://"), {
        message: "URL фида должен начинаться с http(s)://",
      })
      .optional(),
  })
  .refine((v) => Boolean(v.xmlBase64) !== Boolean(v.feedUrl), {
    message: "Передайте либо файл (xmlBase64), либо URL фида (feedUrl)",
  });

async function resolveFeedXml(input: {
  xmlBase64?: string;
  feedUrl?: string;
}): Promise<string> {
  if (input.xmlBase64) return decodeFeedXml(input.xmlBase64);
  return fetchFeedByUrl(input.feedUrl!);
}

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),

  cottages: createRouter({
    list: publicQuery
      .input(
        z.object({
          district: z.string().optional(),
          districts: z.array(z.string()).max(30).optional(),
          locality: z.string().optional(),
          minPrice: z.number().optional(),
          maxPrice: z.number().optional(),
          minBedrooms: z.number().optional(),
          minBeds: z.number().optional(),
          maxBeds: z.number().optional(),
          minArea: z.number().optional(),
          hasBanya: z.boolean().optional(),
          hasPool: z.boolean().optional(),
          hasKupel: z.boolean().optional(),
          hasSauna: z.boolean().optional(),
          hasBilliard: z.boolean().optional(),
          hasBbq: z.boolean().optional(),
          nearWater: z.boolean().optional(),
          partyFriendly: z.boolean().optional(),
          kidsFriendly: z.boolean().optional(),
          weddingFriendly: z.boolean().optional(),
          gatedCommunity: z.boolean().optional(),
          excludeId: z.number().int().positive().optional(),
          search: z.string().optional(),
          sort: z.enum(["price_asc", "price_desc", "area_desc", "newest"]).optional(),
          limit: z.number().int().min(1).max(100).optional(),
          offset: z.number().int().min(0).optional(),
        }),
      )
      .query(({ input }) => findCottages(input)),

    byId: publicQuery
      .input(z.object({ id: z.number() }))
      .query(({ input }) => findCottageById(input.id)),

    bySlug: publicQuery
      .input(z.object({ slug: z.string().trim().min(1).max(191) }))
      .query(async ({ input }) => {
        const row = await findCottageBySlug(input.slug);
        if (!row) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Объект не найден" });
        }
        return row;
      }),

    similar: publicQuery
      .input(
        z.object({
          cottageId: z.number().int().positive(),
          limit: z.number().int().min(1).max(12).optional(),
        }),
      )
      .query(({ input }) => findSimilarCottages(input.cottageId, input.limit ?? 6)),

    landing: publicQuery
      .input(
        z.object({
          slug: z.string().trim().min(1).max(128),
          limit: z.number().int().min(1).max(48).optional(),
          offset: z.number().int().min(0).optional(),
        }),
      )
      .query(async ({ input }) => {
        const data = await findLandingData(input.slug, input.limit ?? 24, input.offset ?? 0);
        if (!data) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Подборка не найдена" });
        }
        return data;
      }),

    landings: publicQuery.query(() => listAvailableLandings()),

    featured: publicQuery
      .input(z.object({ limit: z.number().optional() }).optional())
      .query(({ input }) => findFeaturedCottages(input?.limit ?? 6)),

    districts: publicQuery.query(() => findDistricts()),
  }),

  reviews: createRouter({
    list: publicQuery
      .input(
        z.object({
          cottageId: z.number().int().positive().optional(),
          agencyOnly: z.boolean().optional(),
          limit: z.number().int().min(1).max(100).optional(),
        }),
      )
      .query(({ input }) => listReviews(input)),

    adminCreate: protectedProcedure
      .input(
        z.object({
          cottageId: z.number().int().positive().nullable().optional(),
          author: z.string().trim().min(1).max(128),
          rating: z.number().int().min(1).max(5).nullable().optional(),
          text: z.string().trim().min(1).max(5000),
          source: z.string().trim().min(1).max(64),
          sourceUrl: z.string().trim().url().max(1024).nullable().optional(),
          publishedAt: z.date(),
        }),
      )
      .mutation(({ input }) => createReview(input)),

    adminDelete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(({ input }) => deleteReview(input.id)),
  }),

  leads: createRouter({
    // Rate-limit обязателен — иначе бота заблокируют за спам.
    create: publicQuery
      .input(
        z.object({
          name: z.string().trim().min(1, "Укажите имя").max(128),
          phone: z.string().trim().min(5, "Укажите телефон").max(32),
          cottageId: z.number().optional(),
          checkIn: z.date().optional(),
          checkOut: z.date().optional(),
          guests: z.number().int().min(1).max(100).optional(),
          message: z.string().trim().max(2000).optional(),
          consent: z.literal(true, {
            error: "Необходимо согласие на обработку персональных данных",
          }),
          source: z.string().trim().max(64).optional(),
          // Honeypot: люди не заполняют это поле (скрыто), боты заполняют.
          website: z.string().optional(),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        // Притворяемся успехом, но ничего не сохраняем и никуда не шлём
        if (input.website) return { ok: true };

        const ip = clientIp(ctx.req);
        const rl = rateLimit(`lead:${ip}`, 10, 10 * 60 * 1000);
        if (!rl.allowed) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "Слишком много заявок. Попробуйте через несколько минут.",
          });
        }

        if (input.checkIn && input.checkOut && input.checkOut <= input.checkIn) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Дата выезда должна быть позже даты заезда",
          });
        }

        return createLeadWithConsent(input, ip);
      }),
  }),

  // Календарь на карточке — только чтение, источник — tRPC + TanStack Query.
  // В админке — полное редактирование через tRPC-мутации.
  booking: createRouter({
    listByProperty: publicQuery
      .input(
        z.object({
          cottageId: z.number().int(),
          from: z.date().optional(),
          to: z.date().optional(),
        }),
      )
      .query(({ input }) => {
        const to = input.to ?? new Date(Date.now() + 365 * 24 * 3600 * 1000);
        const from =
          input.from ?? new Date(Date.now() - 90 * 24 * 3600 * 1000);
        return listBookingsByProperty(input.cottageId, from, to);
      }),

    upsert: protectedProcedure
      .input(
        z.object({
          cottageId: z.number().int(),
          startDate: z.date(),
          endDate: z.date(),
          status: z.enum(["BOOKED", "BLOCKED", "AVAILABLE"]),
          priceOverride: z.number().int().positive().nullable().optional(),
          comment: z.string().trim().max(255).optional(),
        }),
      )
      .mutation(({ input }) => upsertBooking(input)),

    deleteRange: protectedProcedure
      .input(
        z.object({
          cottageId: z.number().int(),
          startDate: z.date(),
          endDate: z.date(),
        }),
      )
      .mutation(({ input }) => cancelRange(input)),
  }),

  ical: createRouter({
    getSettings: protectedProcedure
      .input(z.object({ cottageId: z.number().int() }))
      .query(async ({ input, ctx }) => {
        const db = getDb();
        const [cottage] = await db
          .select({
            id: cottages.id,
            title: cottages.title,
            token: cottages.icalExportToken,
            avito: cottages.icalImportAvitoUrl,
            cian: cottages.icalImportCianUrl,
          })
          .from(cottages)
          .where(eq(cottages.id, input.cottageId));
        if (!cottage) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Объект не найден" });
        }

        // Токен генерируем лениво при первом открытии настроек
        let token = cottage.token;
        if (!token) {
          token = randomUUID();
          await db
            .update(cottages)
            .set({ icalExportToken: token })
            .where(eq(cottages.id, cottage.id));
        }

        const site = resolveSiteUrl(ctx.req);
        return {
          exportUrl: `${site}/api/ical/export/${cottage.id}?token=${token}`,
          importAvitoUrl: cottage.avito,
          importCianUrl: cottage.cian,
        };
      }),

    saveSettings: protectedProcedure
      .input(
        z.object({
          cottageId: z.number().int(),
          importAvitoUrl: icalUrl.nullable().optional(),
          importCianUrl: icalUrl.nullable().optional(),
          regenerateExportToken: z.boolean().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const db = getDb();
        const set: Partial<typeof cottages.$inferInsert> = {};
        if (input.importAvitoUrl !== undefined) {
          set.icalImportAvitoUrl = input.importAvitoUrl || null;
        }
        if (input.importCianUrl !== undefined) {
          set.icalImportCianUrl = input.importCianUrl || null;
        }
        if (input.regenerateExportToken) {
          set.icalExportToken = randomUUID();
        }
        if (Object.keys(set).length === 0) return { ok: true };
        await db.update(cottages).set(set).where(eq(cottages.id, input.cottageId));
        return { ok: true };
      }),

    syncProperty: protectedProcedure
      .input(z.object({ cottageId: z.number().int() }))
      .mutation(async ({ input }) => {
        const results = await syncCottageIcal(input.cottageId);
        if (results.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Для объекта не заданы URL импорта iCal",
          });
        }
        return { results };
      }),
  }),

  // Импорт объектов из XML-фида Яндекс.Недвижимости (realty-feed).
  // parse — пробный прогон без записи; import — применение (фронт гоняет
  // батчами по onlyExternalIds, чтобы не ловить таймаут на скачивании фото).
  // Фид передаётся файлом (xmlBase64) или ссылкой (feedUrl) — ровно один источник.
  feed: createRouter({
    parse: protectedProcedure
      .input(feedSourceSchema)
      .mutation(async ({ input }) => {
        try {
          const xml = await resolveFeedXml(input);
          return await planFeedImport(xml);
        } catch (e) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: e instanceof Error ? e.message : "Не удалось разобрать фид",
          });
        }
      }),

    import: protectedProcedure
      .input(
        feedSourceSchema.extend({
          onlyExternalIds: z.array(z.string().min(1).max(64)).max(100).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        try {
          const xml = await resolveFeedXml(input);
          return await importFeed(xml, { onlyExternalIds: input.onlyExternalIds });
        } catch (e) {
          if (e instanceof TRPCError) throw e;
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: e instanceof Error ? e.message : "Не удалось разобрать фид",
          });
        }
      }),
  }),

  // Партнёрские площадки: публично — только опубликованные; правки — через
  // protectedProcedure (Bearer ADMIN_TOKEN), без токена в input.
  partners: createRouter({
    list: publicQuery.query(() => listPublishedPartners()),

    bySlug: publicQuery
      .input(z.object({ slug: z.string().trim().min(1).max(191) }))
      .query(({ input }) => findPartnerBySlug(input.slug)),

    adminList: protectedProcedure.query(() => listAllPartners()),

    byId: protectedProcedure
      .input(z.object({ id: z.number().int() }))
      .query(async ({ input }) => {
        const row = await findPartnerById(input.id);
        if (!row) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Площадка не найдена" });
        }
        return row;
      }),

    create: protectedProcedure
      .input(partnerInputSchema)
      .mutation(({ input }) => createPartner(input)),

    update: protectedProcedure
      .input(partnerInputSchema.extend({ id: z.number().int() }))
      .mutation(({ input }) => {
        const { id, ...data } = input;
        return updatePartner(id, data);
      }),

    setPublished: protectedProcedure
      .input(z.object({ id: z.number().int(), isPublished: z.boolean() }))
      .mutation(({ input }) => setPartnerPublished(input.id, input.isPublished)),

    delete: protectedProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(({ input }) => deletePartner(input.id)),
  }),

  admin: createRouter({
    login: publicQuery
      .input(z.object({ token: z.string() }))
      .mutation(({ input }) => {
        if (input.token !== ADMIN_TOKEN) {
          throw new Error("Неверный пароль");
        }
        return { ok: true, token: ADMIN_TOKEN };
      }),

    listAll: publicQuery
      .input(
        z.object({
          token: z.string(),
          search: z.string().optional(),
          limit: z.number().optional(),
          offset: z.number().optional(),
        }),
      )
      .query(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        const rows = await db.query.cottages.findMany({
          with: { photos: { limit: 1 } },
          orderBy: (t, { desc }) => [desc(t.id)],
          limit: input.limit ?? 50,
          offset: input.offset ?? 0,
        });
        await resolvePhotoUrls(rows);
        return rows;
      }),

    leadsList: publicQuery
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        return db.query.leads.findMany({
          orderBy: (t, { desc }) => [desc(t.id)],
          limit: 100,
        });
      }),

    updateStatus: publicQuery
      .input(
        z.object({
          token: z.string(),
          id: z.number(),
          status: z.enum(["active", "hidden", "sold"]),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        await db
          .update(cottages)
          .set({ status: input.status })
          .where(eq(cottages.id, input.id));
        invalidateLandingIndex();
        return { ok: true };
      }),

    updatePrice: publicQuery
      .input(
        z.object({
          token: z.string(),
          id: z.number(),
          price: z.number(),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        await db
          .update(cottages)
          .set({ price: input.price })
          .where(eq(cottages.id, input.id));
        return { ok: true };
      }),

    updateCottage: publicQuery
      .input(
        z.object({
          token: z.string(),
          id: z.number(),
          title: z.string().min(1),
          address: z.string().optional(),
          district: z.string().optional(),
          description: z.string().optional(),
          seoLead: z.string().max(2000).nullable().optional(),
          locality: z.string().max(128).nullable().optional(),
          nearWater: z.boolean().optional(),
          partyFriendly: z.boolean().optional(),
          kidsFriendly: z.boolean().optional(),
          weddingFriendly: z.boolean().optional(),
          gatedCommunity: z.boolean().optional(),
          totalArea: z.number().nullable().optional(),
          bedrooms: z.number().nullable().optional(),
          beds: z.number().nullable().optional(),
          price: z.number().nullable().optional(),
          priceWeekday: z.number().nullable().optional(),
          priceFriday: z.number().nullable().optional(),
          priceSaturday: z.number().nullable().optional(),
          priceWeekend: z.number().nullable().optional(),
          priceNewyear: z.number().nullable().optional(),
          deposit: z.number().nullable().optional(),
          amenities: z.array(z.string()),
          videoUrl: vkVideoUrl.optional(),
          status: z.enum(["active", "hidden", "sold"]).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();

        const a = input.amenities;
        const has = (...keys: string[]) => a.some((x) => keys.includes(x));
        const description = cleanImportedDescription(input.description);
        const locality = input.locality ?? extractLocality(input.address, input.district);
        const hasBanya = has("Баня");
        const hasPool = has("Бассейн крытый", "Бассейн уличный");
        const detected = detectCottageTags({
          title: input.title,
          description,
          address: input.address ?? null,
          amenities: a.join(", "),
          beds: input.beds ?? null,
          hasBanya,
          hasPool,
        });

        const [existing] = await db
          .select({ slug: cottages.slug })
          .from(cottages)
          .where(eq(cottages.id, input.id));
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Объект не найден" });

        await db
          .update(cottages)
          .set({
            title: input.title,
            slug:
              existing.slug ??
              buildCottageSlug({
                id: input.id,
                title: input.title,
                district: input.district ?? null,
                locality,
              }),
            address: input.address,
            district: input.district,
            locality,
            description,
            seoLead: input.seoLead?.trim() || null,
            nearWater: input.nearWater ?? detected.nearWater,
            partyFriendly: input.partyFriendly ?? detected.partyFriendly,
            kidsFriendly: input.kidsFriendly ?? detected.kidsFriendly,
            weddingFriendly: input.weddingFriendly ?? detected.weddingFriendly,
            gatedCommunity: input.gatedCommunity ?? detected.gatedCommunity,
            totalArea: input.totalArea ?? null,
            bedrooms: input.bedrooms ?? null,
            beds: input.beds ?? null,
            price: input.price ?? null,
            priceWeekday: input.priceWeekday ?? null,
            priceFriday: input.priceFriday ?? null,
            priceSaturday: input.priceSaturday ?? null,
            priceWeekend: input.priceWeekend ?? null,
            priceNewyear: input.priceNewyear ?? null,
            deposit: input.deposit ?? null,
            amenities: input.amenities.join(", "),
            hasBanya,
            hasSauna: has("Сауна"),
            hasPool,
            hasKupel: has("Купель горячая", "Купель холодная"),
            hasBilliard: has("Бильярд"),
            hasBbq: has("Мангальная зона", "Мангал/барбекю", "Барбекю"),
            videoUrl: input.videoUrl !== undefined ? input.videoUrl || null : undefined,
            status: input.status ?? "active",
          })
          .where(eq(cottages.id, input.id));
        invalidateLandingIndex();
        return { ok: true };
      }),

    createCottage: publicQuery
      .input(
        z.object({
          token: z.string(),
          title: z.string().min(1),
          address: z.string().optional(),
          district: z.string().optional(),
          description: z.string().optional(),
          seoLead: z.string().max(2000).nullable().optional(),
          locality: z.string().max(128).nullable().optional(),
          nearWater: z.boolean().optional(),
          partyFriendly: z.boolean().optional(),
          kidsFriendly: z.boolean().optional(),
          weddingFriendly: z.boolean().optional(),
          gatedCommunity: z.boolean().optional(),
          totalArea: z.number().nullable().optional(),
          bedrooms: z.number().nullable().optional(),
          beds: z.number().nullable().optional(),
          price: z.number().nullable().optional(),
          priceWeekday: z.number().nullable().optional(),
          priceFriday: z.number().nullable().optional(),
          priceSaturday: z.number().nullable().optional(),
          priceWeekend: z.number().nullable().optional(),
          priceNewyear: z.number().nullable().optional(),
          deposit: z.number().nullable().optional(),
          amenities: z.array(z.string()),
          videoUrl: vkVideoUrl.optional(),
          status: z.enum(["active", "hidden", "sold"]).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        const a = input.amenities;
        const has = (...keys: string[]) => a.some((x) => keys.includes(x));
        const externalId = `manual-${Date.now()}`;
        const description = cleanImportedDescription(input.description);
        const locality = input.locality ?? extractLocality(input.address, input.district);
        const hasBanya = has("Баня");
        const hasPool = has("Бассейн крытый", "Бассейн уличный");
        const detected = detectCottageTags({
          title: input.title,
          description,
          address: input.address ?? null,
          amenities: a.join(", "),
          beds: input.beds ?? null,
          hasBanya,
          hasPool,
        });

        const [result] = await db.insert(cottages).values({
          externalId,
          title: input.title,
          address: input.address ?? "",
          district: input.district ?? "Ленинградская область",
          locality,
          description,
          seoLead: input.seoLead?.trim() || null,
          nearWater: input.nearWater ?? detected.nearWater,
          partyFriendly: input.partyFriendly ?? detected.partyFriendly,
          kidsFriendly: input.kidsFriendly ?? detected.kidsFriendly,
          weddingFriendly: input.weddingFriendly ?? detected.weddingFriendly,
          gatedCommunity: input.gatedCommunity ?? detected.gatedCommunity,
          totalArea: input.totalArea ?? null,
          bedrooms: input.bedrooms ?? null,
          beds: input.beds ?? null,
          price: input.price ?? null,
          priceWeekday: input.priceWeekday ?? null,
          priceFriday: input.priceFriday ?? null,
          priceSaturday: input.priceSaturday ?? null,
          priceWeekend: input.priceWeekend ?? null,
          priceNewyear: input.priceNewyear ?? null,
          deposit: input.deposit ?? null,
          amenities: input.amenities.join(", "),
          hasBanya,
          hasSauna: has("Сауна"),
          hasPool,
          hasKupel: has("Купель горячая", "Купель холодная"),
          hasBilliard: has("Бильярд"),
          hasBbq: has("Мангальная зона", "Мангал/барбекю", "Барбекю"),
          videoUrl: input.videoUrl || null,
          status: input.status ?? "active",
        });
        const id = Number(result.insertId);
        const slug = buildCottageSlug({
          id,
          title: input.title,
          district: input.district ?? "Ленинградская область",
          locality,
        });
        await db.update(cottages).set({ slug }).where(eq(cottages.id, id));
        invalidateLandingIndex();
        return { ok: true, id };
      }),

    uploadPhoto: publicQuery
      .input(
        z.object({
          token: z.string(),
          cottageId: z.number(),
          name: z.string(),
          contentBase64: z.string(),
          contentType: z.string().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        // лимит 10 МБ на фото
        if (input.contentBase64.length > 14_000_000) {
          throw new Error("Файл слишком большой (максимум 10 МБ)");
        }
        const db = getDb();
        const bytes = Uint8Array.from(
          Buffer.from(input.contentBase64, "base64"),
        );
        assertValidImageBytes(bytes);
        const saved = await fileStorage.uploadFile({
          fileContent: bytes,
          fileName: `cottages/${input.cottageId}/${input.name}`,
          contentType: input.contentType,
        });

        let webKey: string | null = null;
        let thumbKey: string | null = null;
        const variants = await buildWebpVariants(bytes, saved.key);
        if (variants) {
          const [webSaved, thumbSaved] = await Promise.all([
            fileStorage.uploadFile({
              fileContent: variants.web.bytes,
              fileName: variants.web.key,
              contentType: "image/webp",
            }),
            fileStorage.uploadFile({
              fileContent: variants.thumb.bytes,
              fileName: variants.thumb.key,
              contentType: "image/webp",
            }),
          ]);
          webKey = webSaved.key;
          thumbKey = thumbSaved.key;
        }

        const [maxRow] = await db
          .select({ m: sql<number>`coalesce(max(${cottagePhotos.sortOrder}), -1)` })
          .from(cottagePhotos)
          .where(eq(cottagePhotos.cottageId, input.cottageId));
        await db.insert(cottagePhotos).values({
          cottageId: input.cottageId,
          url: `storage://${saved.key}`,
          webKey: webKey ? `storage://${webKey}` : null,
          thumbKey: thumbKey ? `storage://${thumbKey}` : null,
          sortOrder: Number(maxRow?.m ?? -1) + 1,
        });
        const url = (await fileStorage.getPresignedUrl({ key: webKey ?? saved.key })).url;
        return { ok: true, url };
      }),

    deletePhoto: publicQuery
      .input(z.object({ token: z.string(), photoId: z.number() }))
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        const [photo] = await db
          .select()
          .from(cottagePhotos)
          .where(eq(cottagePhotos.id, input.photoId));
        if (!photo) throw new TRPCError({ code: "NOT_FOUND", message: "Фото не найдено" });

        await db.delete(cottagePhotos).where(eq(cottagePhotos.id, input.photoId));
        for (const ref of [photo.url, photo.webKey, photo.thumbKey]) {
          if (ref?.startsWith("storage://")) {
            await fileStorage.deleteFile({ fileKey: ref.slice(10) }).catch(() => undefined);
          }
        }
        return { ok: true };
      }),

    reorderPhotos: publicQuery
      .input(
        z.object({
          token: z.string(),
          cottageId: z.number(),
          orderedIds: z.array(z.number()),
        }),
      )
      .mutation(async ({ input }) => {
        if (input.token !== ADMIN_TOKEN) throw new Error("Нет доступа");
        const db = getDb();
        for (let i = 0; i < input.orderedIds.length; i++) {
          await db
            .update(cottagePhotos)
            .set({ sortOrder: i })
            .where(eq(cottagePhotos.id, input.orderedIds[i]));
        }
        return { ok: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
