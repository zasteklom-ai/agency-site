import {
  BadgeCheck,
  MessageCircleHeart,
  ExternalLink,
  Award,
  Quote,
} from "lucide-react";
import { Star, ExternalLink as ExternalIcon } from "lucide-react";
import { LeadForm } from "@/components/LeadForm";
import { GuestReviewsCarousel } from "@/components/GuestReviewsCarousel";
import { PageMeta } from "@/components/PageMeta";
import { trpc } from "@/providers/trpc";
import { SOCIAL, SITE_URL } from "@/config";

const SERVICE_AWARDS = [
  {
    platform: "ЦИАН",
    level: "Суперагент",
    text: "Высший уровень качества сервиса по версии программы лояльности ЦИАН: отличное общение с клиентами, высокая частота ответов и отсутствие серьёзных нарушений.",
  },
  {
    platform: "Авито",
    level: "Высший уровень сервиса",
    text: "Максимальный рейтинг качества обслуживания на Авито — площадка отмечает скорость наших ответов, вежливость и надёжность сделок.",
  },
];

export default function Reviews() {
  const { data } = trpc.reviews.list.useQuery({ agencyOnly: true, limit: 50 }, { staleTime: 5 * 60_000 });

  const reviewSchema =
    data && data.items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "RealEstateAgent",
          "@id": `${SITE_URL}/#agency`,
          name: "Города Мира",
          url: SITE_URL,
          ...(data.aggregate
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: data.aggregate.rating,
                  reviewCount: data.aggregate.count,
                  bestRating: 5,
                },
              }
            : {}),
          review: data.items.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.author },
            datePublished: r.publishedAt.toISOString().slice(0, 10),
            reviewBody: r.text,
            ...(r.rating != null
              ? { reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } }
              : {}),
          })),
        }
      : undefined;

  return (
    <div className="min-h-screen pt-20">
      <PageMeta
        title="Отзывы об агентстве Города Мира — аренда коттеджей в СПб и ЛО"
        description="Реальные отзывы гостей об аренде коттеджей и банкетах от агентства «Города Мира» на Яндекс Картах и 2ГИС. Суперагент ЦИАН, высший уровень сервиса Авито."
        path="/reviews"
        jsonLd={reviewSchema}
      />
      {/* Заголовок */}
      <div className="bg-[#141414] py-20">
        <div className="container-site text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-[#45c1af]">
            Репутация
          </p>
          <h1 className="font-display mx-auto mt-3 max-w-3xl text-3xl font-bold text-white sm:text-5xl">
            Отзывы наших <span className="text-[#45c1af]">гостей</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-white/60">
            Мы дорожим каждым отзывом — они помогают нам становиться лучше, а
            вам — убедиться, что праздник в надёжных руках.
          </p>
        </div>
      </div>

      {/* Уровни сервиса */}
      <section className="container-site py-16">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center justify-center gap-3 text-center">
            <Award size={28} className="text-[#1f7567]" />
            <h2 className="font-display text-2xl font-bold text-[#1f1f1f] sm:text-3xl">
              Обладатели высшего уровня сервиса
            </h2>
          </div>
          <p className="mx-auto mt-4 max-w-2xl text-center text-sm leading-relaxed text-[#1f1f1f]/60">
            Крупнейшие площадки недвижимости оценили качество нашей работы и
            присвоили агентству «Города Мира» максимальные статусы.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {SERVICE_AWARDS.map((a) => (
              <div
                key={a.platform}
                className="border border-[#e3e7e4] bg-white p-8 text-center"
              >
                <BadgeCheck size={40} className="mx-auto text-[#1f7567]" />
                <p className="mt-4 text-xs uppercase tracking-[0.25em] text-[#1f1f1f]/50">
                  {a.platform}
                </p>
                <h3 className="font-display mt-2 text-2xl font-bold text-[#1f1f1f]">
                  {a.level}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#1f1f1f]/60">
                  {a.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Отзывы гостей */}
      <section className="bg-[#f3f7f6] py-20">
        <div className="container-site">
          <div className="text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#1f7567]/10">
              <Quote size={26} className="text-[#1f7567]" />
            </div>
            <p className="mt-5 text-xs uppercase tracking-[0.3em] text-[#1f7567]">
              Отзывы гостей
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold text-[#1f1f1f] sm:text-4xl">
              Что говорят <span className="text-[#1f7567]">наши гости</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#1f1f1f]/60">
              Все отзывы — реальные: гости оставляют их на независимых
              площадках после праздников, а мы собрали их здесь, чтобы вам было
              проще сделать выбор.
            </p>
          </div>

          <div className="mt-12">
            <GuestReviewsCarousel />
          </div>

          {data && data.items.length > 0 ? (
            <div className="mt-16">
              <div className="flex flex-wrap items-center justify-center gap-4 text-center">
                <h3 className="font-display text-2xl font-bold text-[#1f1f1f]">Отзывы из независимых источников</h3>
                {data.aggregate ? (
                  <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1 text-sm font-semibold text-[#1f7567]">
                    <Star size={16} className="fill-[#1f7567]" /> {data.aggregate.rating} из 5 ({data.aggregate.count})
                  </span>
                ) : null}
              </div>
              <div className="mt-8 grid gap-5 md:grid-cols-2">
                {data.items.slice(0, 8).map((r) => (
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
                    <p className="mt-3 text-sm leading-relaxed text-[#1f1f1f]/70">{r.text}</p>
                    {r.sourceUrl ? (
                      <a
                        href={r.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1 text-xs text-[#1f7567] hover:underline"
                      >
                        Читать на картах <ExternalIcon size={12} />
                      </a>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          ) : null}


          <div className="mx-auto mt-14 max-w-3xl bg-[#1f7567] p-8 text-center sm:p-10">
            <MessageCircleHeart
              size={30}
              className="mx-auto text-white"
            />
            <p className="mt-4 text-sm leading-relaxed text-white/90">
              Побывали у нас на празднике? Расскажите о впечатлениях в нашей
              группе ВКонтакте — ваш отзыв поможет другим гостям сделать выбор,
              а нам — поддерживать высший уровень сервиса.
            </p>
            <a
              href={SOCIAL.vk}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white underline-offset-4 transition-colors hover:underline"
            >
              Оставить отзыв в ВКонтакте <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </section>

      {/* Лид-форма */}
      <section className="bg-[#1a1a1a] py-20">
        <div className="container-site">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[#45c1af]">
                Обратная связь
              </p>
              <h2 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
                Станьте нашим следующим{" "}
                <span className="text-[#45c1af]">довольным гостем</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
                Оставьте заявку — подберём коттедж под ваш праздник и
                организуем всё под ключ, как уже сделали для сотен семей и
                компаний.
              </p>
            </div>
            <div className="border border-white/10 bg-[#1f1f1f] p-8 text-white sm:p-10">
              <LeadForm dark />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
