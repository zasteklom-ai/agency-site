import { useState } from "react";
import { Navigate, Link, useParams } from "react-router";
import { trpc } from "@/providers/trpc";
import { BookingCalendar } from "@/components/BookingCalendar";
import { CottageCard } from "@/components/CottageCard";
import { formatPrice } from "@/lib/format";
import { PhoneContact } from "@/components/PhoneContact";
import { PageMeta } from "@/components/PageMeta";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { FaqSection } from "@/components/seo/FaqSection";
import { parseVkVideoUrl, buildVkVideoEmbedUrl } from "@contracts/vk-video";
import { CONTACTS, SITE_URL } from "@contracts/site";
import {
  buildCottageH1,
  buildCottageSeoDescription,
  buildCottageSeoTitle,
  cottagePath,
  formatRub,
} from "@contracts/cottage-seo";
import {
  BedDouble,
  Users,
  Maximize,
  MapPin,
  Waves,
  Flame,
  Droplets,
  Sparkles,
  Target,
  ChevronLeft,
  ChevronRight,
  Check,
  Trees,
  Clapperboard,
  Play,
  Star,
  ExternalLink,
} from "lucide-react";
import NotFound from "./NotFound";

function keyFeature(c: {
  hasBanya: boolean;
  hasSauna: boolean;
  hasPool: boolean;
  hasKupel: boolean;
  hasBilliard: boolean;
  hasBbq: boolean;
}): { icon: typeof Flame; name: string } | null {
  if (c.hasPool && (c.hasBanya || c.hasSauna)) return { icon: Waves, name: "Спа-комплекс" };
  if (c.hasBanya && c.hasKupel) return { icon: Flame, name: "Банный комплекс" };
  if (c.hasPool) return { icon: Waves, name: "Бассейн" };
  if (c.hasBanya && c.hasSauna) return { icon: Flame, name: "Баня и сауна" };
  if (c.hasBanya) return { icon: Flame, name: "Баня" };
  if (c.hasSauna) return { icon: Sparkles, name: "Сауна" };
  if (c.hasKupel) return { icon: Droplets, name: "Купель" };
  if (c.hasBilliard) return { icon: Target, name: "Бильярд" };
  if (c.hasBbq) return { icon: Flame, name: "Мангальная зона" };
  return null;
}

export default function CottageDetail() {
  const { id, slug } = useParams<{ id?: string; slug?: string }>();
  const numericId = id ? Number(id) : null;

  const bySlugQuery = trpc.cottages.bySlug.useQuery(
    { slug: slug ?? "" },
    { enabled: Boolean(slug), retry: false },
  );
  const byIdQuery = trpc.cottages.byId.useQuery(
    { id: numericId ?? 0 },
    { enabled: numericId != null && Number.isInteger(numericId) && numericId > 0, retry: false },
  );

  const cottage = slug ? bySlugQuery.data : byIdQuery.data;
  const isLoading = slug ? bySlugQuery.isLoading : byIdQuery.isLoading;
  const isError = slug ? bySlugQuery.isError : byIdQuery.isError;

  const [photoIndex, setPhotoIndex] = useState(0);

  const { data: similar = [] } = trpc.cottages.similar.useQuery(
    { cottageId: cottage?.id ?? 0, limit: 6 },
    { enabled: Boolean(cottage?.id), staleTime: 5 * 60_000 },
  );
  const { data: reviewsData } = trpc.reviews.list.useQuery(
    { cottageId: cottage?.id ?? 0, limit: 6 },
    { enabled: Boolean(cottage?.id), staleTime: 5 * 60_000 },
  );
  const { data: availableLandings } = trpc.cottages.landings.useQuery(undefined, { staleTime: 5 * 60_000 });

  if (numericId != null && (!Number.isInteger(numericId) || numericId <= 0)) {
    return <NotFound />;
  }
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#1f7567] border-t-transparent" />
      </div>
    );
  }
  if (isError || !cottage || cottage.status !== "active") {
    return <NotFound />;
  }
  // Клиентский фолбэк для старой ссылки /cottage/:id (при прямом заходе сервер отдаёт 301)
  if (!slug && cottage.slug) {
    return <Navigate to={cottagePath(cottage)} replace />;
  }

  const canonicalPath = cottagePath(cottage);
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;
  const ogImageUrl = `${SITE_URL}/api/og/${cottage.id}`;
  const pageTitle = buildCottageSeoTitle(cottage);
  const pageDescription = buildCottageSeoDescription(cottage);
  const h1 = buildCottageH1(cottage);

  const photos = cottage.photos.length > 0 ? cottage.photos.map((p) => p.webUrl ?? p.url) : ["/placeholder.jpg"];
  const videoRef = cottage.videoUrl ? parseVkVideoUrl(cottage.videoUrl) : null;
  const media: ({ type: "photo"; url: string } | { type: "video" })[] = photos.map((url) => ({ type: "photo" as const, url }));
  if (videoRef) media.splice(1, 0, { type: "video" });
  const activeMedia = media[photoIndex] ?? media[0];

  const place = cottage.locality ?? cottage.district ?? "Ленинградская область";
  const districtLanding = (availableLandings ?? []).find(
    (l) =>
      (cottage.district && l.landing.filters.district === cottage.district) ||
      (cottage.locality && l.landing.filters.locality === cottage.locality),
  );

  const tariffs = [
    { label: "Будни (пн–чт)", value: cottage.priceWeekday },
    { label: "Пятница", value: cottage.priceFriday },
    { label: "Суббота", value: cottage.priceSaturday },
    { label: "Выходные", value: cottage.priceWeekend },
    { label: "Новый год", value: cottage.priceNewyear },
  ].filter((t): t is { label: string; value: number } => t.value != null && t.value > 0);

  const amenities = [
    cottage.hasBanya && { icon: Flame, label: "Баня" },
    cottage.hasSauna && { icon: Sparkles, label: "Сауна" },
    cottage.hasPool && { icon: Waves, label: "Бассейн" },
    cottage.hasKupel && { icon: Droplets, label: "Купель" },
    cottage.hasBilliard && { icon: Target, label: "Бильярд" },
    cottage.hasBbq && { icon: Flame, label: "Мангальная зона" },
    cottage.nearWater && { icon: Waves, label: "Рядом с водой" },
    cottage.kidsFriendly && { icon: Users, label: "Можно с детьми" },
  ].filter(Boolean) as { icon: typeof Flame; label: string }[];

  const feature = keyFeature(cottage);
  const specs = [
    cottage.bedrooms != null && { icon: BedDouble, label: "Спален", value: String(cottage.bedrooms) },
    cottage.beds != null && { icon: Users, label: "Спальных мест", value: String(cottage.beds) },
    cottage.totalArea != null && { icon: Maximize, label: "Площадь дома", value: `${cottage.totalArea} м²` },
    cottage.landArea != null && { icon: Trees, label: "Участок", value: `${cottage.landArea} сот.` },
    feature && { icon: feature.icon, label: "Особенность", value: feature.name },
  ].filter(Boolean) as { icon: typeof Flame; label: string; value: string }[];

  const price = cottage.priceWeekday ?? cottage.price;
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LodgingBusiness",
        "@id": `${canonicalUrl}#lodging`,
        name: h1,
        description: pageDescription,
        url: canonicalUrl,
        telephone: CONTACTS.phoneRaw,
        priceRange: price ? `от ${formatRub(price)}/сутки` : undefined,
        image: photos.slice(0, 10).map((url) => (url.startsWith("http") ? url : `${SITE_URL}${url}`)),
        address: {
          "@type": "PostalAddress",
          streetAddress: cottage.address ?? undefined,
          addressLocality: place,
          addressRegion: cottage.district ?? "Ленинградская область",
          addressCountry: "RU",
        },
        ...(cottage.lat != null && cottage.lng != null
          ? { geo: { "@type": "GeoCoordinates", latitude: cottage.lat, longitude: cottage.lng } }
          : {}),
        checkinTime: "14:00",
        checkoutTime: "12:00",
        amenityFeature: amenities.map((a) => ({
          "@type": "LocationFeatureSpecification",
          name: a.label,
          value: true,
        })),
        containsPlace: {
          "@type": "Accommodation",
          name: cottage.title,
          numberOfBedrooms: cottage.bedrooms ?? undefined,
          floorSize: cottage.totalArea
            ? { "@type": "QuantitativeValue", value: cottage.totalArea, unitCode: "MTK" }
            : undefined,
          occupancy: cottage.beds
            ? { "@type": "QuantitativeValue", maxValue: cottage.beds, unitText: "гостей" }
            : undefined,
        },
        ...(price
          ? {
              makesOffer: {
                "@type": "Offer",
                url: canonicalUrl,
                price,
                priceCurrency: "RUB",
                availability: "https://schema.org/InStock",
                eligibleQuantity: { "@type": "QuantitativeValue", unitText: "сутки" },
              },
            }
          : {}),
        ...(reviewsData && reviewsData.items.length > 0
          ? {
              review: reviewsData.items.slice(0, 5).map((r) => ({
                "@type": "Review",
                author: { "@type": "Person", name: r.author },
                datePublished: r.publishedAt.toISOString().slice(0, 10),
                reviewBody: r.text,
                ...(r.rating != null
                  ? { reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } }
                  : {}),
              })),
              ...(reviewsData.aggregate
                ? {
                    aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: reviewsData.aggregate.rating,
                      reviewCount: reviewsData.aggregate.count,
                      bestRating: 5,
                    },
                  }
                : {}),
            }
          : {}),
      },
    ],
  };

  const faqItems = [
    {
      question: `Как забронировать «${cottage.title}» на нужные даты?`,
      answer:
        "Выберите диапазон дат в календаре занятости на этой странице и нажмите «Оформить заявку» или позвоните менеджеру. Мы подтвердим свободные даты у собственника, согласуем итоговую стоимость и вышлем договор.",
    },
    {
      question: "Что входит в стоимость и нужен ли залог?",
      answer: cottage.deposit
        ? `В стоимость входит проживание, постельное бельё и базовое оснащение дома. Предусмотрен возвратный залог ${formatRub(cottage.deposit)}, который возвращается после проверки объекта при выезде. Топка бани и дополнительные услуги уточняются при бронировании.`
        : "В стоимость входит проживание, постельное бельё и базовое оснащение дома. Условия по залогу, топке бани и дополнительным услугам менеджер согласует с собственником до оплаты.",
    },
    ...(cottage.hasBanya || cottage.hasSauna
      ? [
          {
            question: "Как работает баня и сколько стоит топка?",
            answer:
              "Парная готовится к заезду по согласованию с менеджером. В одних случаях первая топка и дрова включены в аренду, в других оплачиваются отдельно — точную стоимость подскажет менеджер до подтверждения брони.",
          },
        ]
      : []),
    ...(cottage.hasPool
      ? [
          {
            question: "Бассейн доступен круглый год?",
            answer:
              "Крытый отапливаемый бассейн работает в любой сезон. Перед купанием необходимо принять душ; дети допускаются к воде только в сопровождении взрослых.",
          },
        ]
      : []),
    {
      question: "Во сколько заезд и выезд?",
      answer:
        "Стандартный заезд — с 14:00, выезд — до 12:00. Если соседние даты свободны, время можно сдвинуть по согласованию с менеджером.",
    },
    {
      question: "Можно ли с детьми и домашними животными?",
      answer: cottage.kidsFriendly
        ? "Дом подходит для отдыха с детьми. Размещение с домашними животными согласовывается индивидуально — сообщите о питомце при бронировании."
        : "Возможность размещения с детьми и домашними животными зависит от правил собственника — уточните детали у менеджера перед бронированием.",
    },
  ];

  return (
    <div className="min-h-screen pt-20">
      <PageMeta
        title={pageTitle}
        description={pageDescription}
        path={canonicalPath}
        image={ogImageUrl}
        imageSize={{ width: 1200, height: 630 }}
        jsonLd={jsonLd}
      />

      <div className="container-site py-8">
        <Breadcrumbs
          items={[
            { label: "Главная", to: "/" },
            { label: "Каталог", to: "/catalog" },
            ...(districtLanding ? [{ label: districtLanding.landing.navLabel, to: districtLanding.landing.path }] : []),
            { label: cottage.title },
          ]}
        />

        <article className="mt-6 grid gap-10 lg:grid-cols-[1fr_420px]">
          <div>
            <div className="relative aspect-[16/10] overflow-hidden bg-[#e3e7e4]">
              {activeMedia.type === "video" && videoRef ? (
                <iframe
                  key="video"
                  src={buildVkVideoEmbedUrl(videoRef)}
                  title={`Видеообзор: ${cottage.title}`}
                  className="absolute inset-0 h-full w-full"
                  allow="encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <img
                  src={activeMedia.type === "photo" ? activeMedia.url : photos[0]}
                  alt={`${h1} — фото`}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
              {media.length > 1 && (
                <>
                  <button
                    onClick={() => setPhotoIndex((photoIndex - 1 + media.length) % media.length)}
                    className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-black/50 text-white transition-colors hover:bg-[#45c1af] hover:text-[#141414]"
                    aria-label="Предыдущий материал"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    onClick={() => setPhotoIndex((photoIndex + 1) % media.length)}
                    className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-black/50 text-white transition-colors hover:bg-[#45c1af] hover:text-[#141414]"
                    aria-label="Следующий материал"
                  >
                    <ChevronRight size={20} />
                  </button>
                  <div className="absolute bottom-4 right-4 bg-black/60 px-3 py-1 text-xs text-white">
                    {photoIndex + 1} / {media.length}
                  </div>
                </>
              )}
            </div>

            {media.length > 1 && (
              <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
                {media.slice(0, 12).map((item, i) => (
                  <button
                    key={item.type === "video" ? "video" : item.url}
                    onClick={() => setPhotoIndex(i)}
                    className={`relative aspect-[4/3] overflow-hidden border-2 transition-colors ${
                      i === photoIndex ? "border-[#1f7567]" : "border-transparent"
                    }`}
                    aria-label={item.type === "video" ? "Видеообзор" : `Фото ${i + 1}`}
                  >
                    {item.type === "video" ? (
                      <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#141414] text-white">
                        <Play size={18} className="text-[#45c1af]" />
                        <span className="text-[10px] uppercase tracking-wider text-white/60">Видео</span>
                      </span>
                    ) : (
                      <img src={item.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6 bg-[#141414] p-7 text-white">
              <p className="text-xs uppercase tracking-[0.25em] text-[#45c1af]">
                {cottage.district ?? "Ленинградская область"}
                {cottage.locality ? ` · ${cottage.locality}` : ""}
              </p>
              <h1 className="font-display mt-2 text-2xl font-bold leading-snug sm:text-3xl">{h1}</h1>
              {cottage.address ? (
                <address className="mt-4 flex items-center gap-2 text-sm not-italic text-white/60">
                  <MapPin size={14} className="shrink-0 text-[#45c1af]" />
                  <span>{cottage.address}</span>
                </address>
              ) : null}

              {specs.length > 0 && (
                <div className="mt-6 flex flex-wrap border-l border-t border-white/10">
                  {specs.map((s) => (
                    <div key={s.label} className="w-1/2 border-b border-r border-white/10 bg-[#1a1a1a] p-4 sm:w-1/3">
                      <s.icon size={18} className="text-[#45c1af]" />
                      <div className="font-display mt-2 text-lg">{s.value}</div>
                      <div className="text-xs text-white/50">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold text-[#45c1af]">{formatPrice(price)}</span>
                    <span className="text-sm text-white/50">/ сутки</span>
                  </div>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-white/40">
                    Итоговая стоимость зависит от дат и количества гостей. Менеджер подтвердит точную цену до оплаты.
                  </p>
                </div>
                {videoRef && (
                  <button
                    onClick={() => setPhotoIndex(media.findIndex((m) => m.type === "video"))}
                    className="inline-flex items-center gap-2 border border-[#45c1af]/50 px-4 py-2.5 text-sm text-[#45c1af] transition-colors hover:bg-[#45c1af] hover:text-[#141414]"
                  >
                    <Clapperboard size={16} />
                    Смотреть видеообзор
                  </button>
                )}
              </div>
            </div>

            {cottage.seoLead ? (
              <p className="mt-8 border-l-2 border-[#1f7567] pl-5 text-base leading-relaxed text-[#1f1f1f]/85">
                {cottage.seoLead}
              </p>
            ) : null}

            {cottage.description ? (
              <div className="mt-10">
                <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">Описание</h2>
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#1f1f1f]/70">{cottage.description}</p>
              </div>
            ) : null}

            {tariffs.length > 0 || cottage.deposit ? (
              <div className="mt-10">
                <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">Тарифы и условия оплаты</h2>
                <div className="mt-5 divide-y divide-[#e3e7e4] border border-[#e3e7e4] bg-white">
                  {tariffs.map((t) => (
                    <div key={t.label} className="flex items-center justify-between px-5 py-3.5 text-sm">
                      <span className="text-[#1f1f1f]/65">{t.label}</span>
                      <span className="font-semibold text-[#1f1f1f]">{formatRub(t.value)} / сутки</span>
                    </div>
                  ))}
                  {cottage.deposit ? (
                    <div className="flex items-center justify-between bg-[#f2f6f4] px-5 py-3.5 text-sm">
                      <span className="text-[#1f1f1f]/65">Возвратный залог за сохранность имущества</span>
                      <span className="font-semibold text-[#1f7567]">{formatRub(cottage.deposit)}</span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {amenities.length > 0 && (
              <div className="mt-10">
                <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">Удобства</h2>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {amenities.map((a) => (
                    <div key={a.label} className="flex items-center gap-3 border border-[#e3e7e4] bg-white px-4 py-3">
                      <a.icon size={18} className="shrink-0 text-[#1f7567]" />
                      <span className="text-sm">{a.label}</span>
                    </div>
                  ))}
                  {["Wi-Fi", "Парковка", "Постельное бельё", "Посуда", "Телевизор"].map((label) => (
                    <div key={label} className="flex items-center gap-3 border border-[#e3e7e4] bg-white px-4 py-3">
                      <Check size={18} className="shrink-0 text-[#1f7567]" />
                      <span className="text-sm">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="sticky top-32">
              <div className="border border-[#e3e7e4] bg-white p-5">
                <h2 className="font-display text-lg font-bold text-[#1f1f1f]">Календарь занятости</h2>
                <p className="mt-1 text-xs text-[#1f1f1f]/50">
                  Первый клик — дата заезда, второй — дата выезда. Затем нажмите «Оформить заявку».
                </p>
                <div className="mt-4">
                  <BookingCalendar cottageId={cottage.id} cottageTitle={cottage.title} />
                </div>
                <div className="mt-5 flex justify-center border-t border-[#e3e7e4] pt-4">
                  <PhoneContact variant="card" />
                </div>
              </div>
            </div>
          </div>
        </article>

        {reviewsData && reviewsData.items.length > 0 ? (
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">Отзывы гостей</h2>
              {reviewsData.aggregate ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1f1f1f]">
                  <Star size={18} className="fill-[#1f7567] text-[#1f7567]" />
                  {reviewsData.aggregate.rating} · {reviewsData.aggregate.count} оценок
                </div>
              ) : null}
            </div>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {reviewsData.items.map((r) => (
                <article key={r.id} className="border border-[#e3e7e4] bg-white p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-[#1f1f1f]">{r.author}</span>
                    {r.rating != null ? (
                      <span className="flex items-center gap-1 text-sm text-[#1f7567]">
                        <Star size={14} className="fill-[#1f7567]" /> {r.rating}/5
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[#1f1f1f]/45">
                    {r.publishedAt.toLocaleDateString("ru-RU")} · {r.source}
                  </p>
                  <p className="mt-3 line-clamp-6 text-sm leading-relaxed text-[#1f1f1f]/70">{r.text}</p>
                  {r.sourceUrl ? (
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-1 text-xs text-[#1f7567] hover:underline"
                    >
                      Источник отзыва <ExternalLink size={12} />
                    </a>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {similar.length > 0 && (
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">
                Похожие коттеджи{cottage.district ? ` — ${cottage.district}` : ""}
              </h2>
              {districtLanding ? (
                <Link to={districtLanding.landing.path} className="text-sm uppercase tracking-wider text-[#1f7567] hover:text-[#185f54]">
                  Все коттеджи направления →
                </Link>
              ) : null}
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((s) => (
                <div key={s.id} onClick={() => setPhotoIndex(0)}>
                  <CottageCard cottage={s} />
                </div>
              ))}
            </div>
          </section>
        )}

        <FaqSection title="Частые вопросы об этом коттедже" items={faqItems} />
      </div>
    </div>
  );
}
