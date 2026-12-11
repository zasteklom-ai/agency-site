import { Link, useSearchParams } from "react-router";
import { ArrowRight, MapPin, Users } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { CottageCard } from "@/components/CottageCard";
import { formatPrice } from "@/lib/format";
import { LeadForm } from "@/components/LeadForm";
import { PageMeta } from "@/components/PageMeta";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { FaqSection } from "@/components/seo/FaqSection";
import { LandingMap } from "@/components/seo/LandingMap";
import { Pagination } from "@/components/seo/Pagination";
import NotFound from "./NotFound";
import { LANDING_BY_SLUG, fillLandingTemplate } from "@contracts/landings";
import { CATALOG_PAGE_SIZE, SITE_URL } from "@contracts/site";
import { cottagePath } from "@contracts/cottage-seo";

export default function LandingPage({ slug: landingSlug }: { slug: string }) {
  const [params] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const limit = CATALOG_PAGE_SIZE;

  const { data, isLoading, error } = trpc.cottages.landing.useQuery(
    { slug: landingSlug, limit, offset: (page - 1) * limit },
    { staleTime: 60_000 },
  );
  const { data: availableLandings } = trpc.cottages.landings.useQuery(undefined, { staleTime: 5 * 60_000 });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#1f7567] border-t-transparent" />
      </div>
    );
  }

  if (error || !data || !data.available) {
    return <NotFound />;
  }

  const { landing, total, minPrice, maxPrice, items, mapPoints, summary } = data;
  const stats = { count: total, minPrice };
  const basePath = landing.path;
  const canonicalPath = page > 1 ? `${basePath}?page=${page}` : basePath;
  const title = fillLandingTemplate(landing.title, stats);
  const description = fillLandingTemplate(landing.description, stats);
  const totalPages = Math.ceil(total / limit);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: landing.h1,
    description,
    numberOfItems: total,
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: (page - 1) * limit + i + 1,
      url: `${SITE_URL}${cottagePath(c)}`,
      name: c.title,
    })),
  };

  const availableSet = new Set((availableLandings ?? []).map((l) => l.landing.slug));
  const related = landing.related
    .map((slug) => LANDING_BY_SLUG.get(slug))
    .filter((l): l is NonNullable<typeof l> => !!l && availableSet.has(l.slug));

  const amenityFacts: string[] = [];
  if (summary) {
    if (summary.withBanya > 0) amenityFacts.push(`с баней или сауной — ${summary.withBanya}`);
    if (summary.withPool > 0) amenityFacts.push(`с бассейном — ${summary.withPool}`);
    if (summary.withKupel > 0) amenityFacts.push(`с купелью — ${summary.withKupel}`);
    if (summary.withBbq > 0) amenityFacts.push(`с мангалом — ${summary.withBbq}`);
  }

  return (
    <div className="min-h-screen pt-20">
      <PageMeta
        title={title}
        description={description}
        path={canonicalPath}
        jsonLd={itemListJsonLd}
      />

      <div className="bg-[#141414] py-14">
        <div className="container-site">
          <div className="text-white/60 [&_a]:text-white/60 [&_a:hover]:text-[#45c1af] [&_span]:text-white/85">
            <Breadcrumbs
              items={[
                { label: "Главная", to: "/" },
                { label: "Каталог", to: "/catalog" },
                { label: landing.h1 },
              ]}
            />
          </div>
          <h1 className="font-display mt-5 max-w-4xl text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl">
            {landing.h1}
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-white/70">
            <span>{total} {pluralObjects(total)} в подборке</span>
            {minPrice ? <span>Цены от {formatPrice(minPrice)} за сутки</span> : null}
            <span>Работаем по договору, без комиссии для гостей</span>
          </div>
        </div>
      </div>

      <div className="container-site py-10">
        {/* Уникальный блок фактов по реальной выборке БД */}
        {summary ? (
          <div className="mb-10 grid gap-px bg-[#e3e7e4] sm:grid-cols-3">
            <div className="bg-white p-5">
              <Users size={20} className="text-[#1f7567]" />
              <p className="mt-2 text-sm font-semibold text-[#1f1f1f]">
                {summary.minBeds && summary.maxBeds
                  ? `Вместимость: от ${summary.minBeds} до ${summary.maxBeds} гостей`
                  : "Дома для семьи и компаний"}
              </p>
            </div>
            <div className="bg-white p-5">
              <MapPin size={20} className="text-[#1f7567]" />
              <p className="mt-2 text-sm font-semibold text-[#1f1f1f]">
                {minPrice && maxPrice
                  ? `Бюджет: ${formatPrice(minPrice)} – ${formatPrice(maxPrice)} / сутки`
                  : "Стоимость уточняется на даты"}
              </p>
            </div>
            <div className="bg-white p-5">
              <ArrowRight size={20} className="text-[#1f7567]" />
              <p className="mt-2 text-sm font-semibold text-[#1f1f1f]">
                {amenityFacts.length > 0 ? amenityFacts.slice(0, 2).join(" · ") : "Проверенные объекты"}
              </p>
            </div>
          </div>
        ) : null}

        {items.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <CottageCard key={c.id} cottage={c} />
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-[#1f1f1f]/60">На этой странице объектов нет — вернитесь на первую страницу подборки.</p>
        )}

        <Pagination basePath={basePath} params={params} page={page} totalPages={totalPages} />

        <section className="mx-auto mt-16 max-w-4xl">
          <h2 className="font-display text-2xl font-bold text-[#1f1f1f] sm:text-3xl">О направлении и аренде</h2>
          <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#1f1f1f]/70 sm:text-base">
            {landing.intro.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
            {amenityFacts.length > 0 ? (
              <p>
                По актуальным данным каталога в этой подборке доступно {total} {pluralObjects(total)}
                {summary?.minBeds && summary?.maxBeds
                  ? ` вместимостью от ${summary.minBeds} до ${summary.maxBeds} человек`
                  : ""}
                . Среди них: {amenityFacts.join(", ")}. Актуальную стоимость и свободные даты на ваш период менеджер подтвердит перед бронированием.
              </p>
            ) : null}
          </div>
        </section>

        <LandingMap points={mapPoints} label={`Расположение объектов: ${landing.h1}`} />

        {related.length > 0 ? (
          <section className="mt-16">
            <h2 className="font-display text-2xl font-bold text-[#1f1f1f]">Похожие подборки</h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  to={r.path}
                  className="border border-[#d8dcd9] bg-white px-4 py-2.5 text-sm text-[#1f1f1f]/75 transition-colors hover:border-[#1f7567] hover:text-[#1f7567]"
                >
                  {r.navLabel}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <FaqSection title="Частые вопросы об аренде" items={landing.faq} />
      </div>

      <section className="mt-8 bg-[#141414] py-16">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2">
          <div className="text-white">
            <h2 className="font-display text-3xl font-bold">Подберём свободный коттедж за 15 минут</h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
              Оставьте даты и количество гостей — менеджер проверит актуальную занятость, пришлёт подборку с точными ценами и организует просмотр.
            </p>
          </div>
          <div className="bg-[#1f1f1f] p-7 text-white sm:p-9">
            <LeadForm dark />
          </div>
        </div>
      </section>
    </div>
  );
}

function pluralObjects(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return "объектов";
  switch (n % 10) {
    case 1: return "объект";
    case 2:
    case 3:
    case 4: return "объекта";
    default: return "объектов";
  }
}
