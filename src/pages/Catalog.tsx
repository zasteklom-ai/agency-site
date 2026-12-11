import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { SlidersHorizontal, X, Search } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { CottageCard } from "@/components/CottageCard";
import { PageMeta } from "@/components/PageMeta";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { Pagination } from "@/components/seo/Pagination";
import { parseCatalogPage, parseCatalogQuery, type CatalogSort } from "@contracts/catalog";
import { CATALOG_PAGE_SIZE } from "@contracts/site";
import { formatRub } from "@contracts/cottage-seo";

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(params.get("search") ?? "");

  const page = parseCatalogPage(params);
  const queryInput = useMemo(() => parseCatalogQuery(params), [params]);

  const { data: districts } = trpc.cottages.districts.useQuery();
  const { data: landings } = trpc.cottages.landings.useQuery(undefined, { staleTime: 5 * 60_000 });
  const { data, isLoading } = trpc.cottages.list.useQuery(queryInput);

  const total = data?.total ?? 0;
  const minPrice = data?.minPrice ?? null;
  const totalPages = Math.ceil(total / CATALOG_PAGE_SIZE);
  const canonicalPath = page > 1 ? `/catalog?page=${page}` : "/catalog";

  const title = minPrice
    ? `Снять коттедж на сутки в СПб и Ленобласти — от ${formatRub(minPrice)} | Города Мира`
    : "Каталог коттеджей посуточно в СПб и Ленобласти — Города Мира";
  const description = `${total > 0 ? `${total} проверенных коттеджей` : "Каталог коттеджей"} посуточно в СПб и Ленинградской области${minPrice ? ` от ${formatRub(minPrice)}/сутки` : ""}. Фильтры по бане, бассейну, купели, спальням и району. Без комиссии.`;

  const updateParams = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete("page");
    setParams(next);
  };

  const reset = () => {
    setSearchDraft("");
    setParams(new URLSearchParams());
  };

  const activeCount =
    (params.get("district") ? 1 : 0) +
    (params.get("min_bedrooms") ? 1 : 0) +
    (params.get("min_beds") ? 1 : 0) +
    (params.get("max_price") ? 1 : 0) +
    (params.get("banya") === "1" ? 1 : 0) +
    (params.get("pool") === "1" ? 1 : 0) +
    (params.get("kupel") === "1" ? 1 : 0) +
    (params.get("sauna") === "1" ? 1 : 0);

  const filterPanel = (
    <div className="flex flex-col gap-6">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#1f1f1f]/60">Район</label>
        <select
          value={params.get("district") ?? ""}
          onChange={(e) => updateParams({ district: e.target.value || null })}
          className="w-full border border-[#d8dcd9] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f7567]"
        >
          <option value="">Все районы</option>
          {districts?.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#1f1f1f]/60">Удобства</span>
        <div className="flex flex-col gap-2.5">
          {(
            [
              ["banya", "Баня"],
              ["pool", "Бассейн"],
              ["kupel", "Купель"],
              ["sauna", "Сауна"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={params.get(key) === "1"}
                onChange={(e) => updateParams({ [key]: e.target.checked ? "1" : null })}
                className="h-4 w-4 accent-[#1f7567]"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#1f1f1f]/60">Спален от</span>
        <div className="flex flex-wrap gap-2">
          {[2, 3, 4, 5, 6].map((n) => {
            const active = Number(params.get("min_bedrooms")) === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => updateParams({ min_bedrooms: active ? null : String(n) })}
                className={`border px-3.5 py-2 text-sm transition-colors ${
                  active ? "border-[#1f7567] bg-[#1f7567] text-white" : "border-[#d8dcd9] hover:border-[#1f7567]"
                }`}
              >
                {n}+
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#1f1f1f]/60">Спальных мест от</span>
        <div className="flex flex-wrap gap-2">
          {[6, 10, 14, 20].map((n) => {
            const active = Number(params.get("min_beds")) === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => updateParams({ min_beds: active ? null : String(n) })}
                className={`border px-3.5 py-2 text-sm transition-colors ${
                  active ? "border-[#1f7567] bg-[#1f7567] text-white" : "border-[#d8dcd9] hover:border-[#1f7567]"
                }`}
              >
                {n}+
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#1f1f1f]/60">
          Цена за сутки до, ₽
        </label>
        <input
          type="number"
          min={0}
          defaultValue={params.get("max_price") ?? ""}
          key={params.get("max_price") ?? "empty"}
          onBlur={(e) => updateParams({ max_price: e.target.value || null })}
          placeholder="Например, 30000"
          className="w-full border border-[#d8dcd9] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f7567]"
        />
      </div>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={reset}
          className="flex items-center justify-center gap-2 border border-[#d8dcd9] py-2.5 text-xs uppercase tracking-wider text-[#1f1f1f]/60 transition-colors hover:border-[#1f7567] hover:text-[#1f7567]"
        >
          <X size={14} /> Сбросить фильтры ({activeCount})
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen pt-20">
      <PageMeta title={title} description={description} path={canonicalPath} />

      <div className="bg-[#141414] py-12">
        <div className="container-site">
          <div className="[&_a]:text-white/60 [&_span]:text-white/85">
            <Breadcrumbs items={[{ label: "Главная", to: "/" }, { label: "Каталог коттеджей" }]} />
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.3em] text-[#45c1af]">
            {data ? `${total} объектов` : "Каталог"}
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
            Каталог коттеджей посуточно в СПб и Ленобласти
          </h1>
        </div>
      </div>

      {landings && landings.length > 0 ? (
        <div className="border-b border-[#e3e7e4] bg-white py-5">
          <div className="container-site flex flex-wrap gap-2">
            {landings.slice(0, 14).map(({ landing }) => (
              <Link
                key={landing.slug}
                to={landing.path}
                className="border border-[#d8dcd9] px-3.5 py-1.5 text-xs text-[#1f1f1f]/70 transition-colors hover:border-[#1f7567] hover:text-[#1f7567]"
              >
                {landing.navLabel}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className="sticky top-20 z-30 border-b border-[#e8e2d5] bg-[#f2f6f4]/95 py-4 backdrop-blur">
        <form
          className="container-site flex flex-wrap items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            updateParams({ search: searchDraft.trim() || null });
          }}
        >
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1f1f1f]/40" />
            <input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Поиск по названию или адресу"
              className="w-full border border-[#d8dcd9] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#1f7567]"
            />
          </div>
          <select
            value={(params.get("sort") as CatalogSort) ?? "newest"}
            onChange={(e) => updateParams({ sort: e.target.value === "newest" ? null : e.target.value })}
            className="border border-[#d8dcd9] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f7567]"
            aria-label="Сортировка"
          >
            <option value="newest">Сначала новые</option>
            <option value="price_asc">Цена: по возрастанию</option>
            <option value="price_desc">Цена: по убыванию</option>
            <option value="area_desc">Площадь: по убыванию</option>
          </select>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex items-center gap-2 border border-[#1f7567] px-4 py-2.5 text-sm text-[#1f7567] lg:hidden"
          >
            <SlidersHorizontal size={16} />
            Фильтры {activeCount > 0 && `(${activeCount})`}
          </button>
        </form>
      </div>

      <div className="container-site flex gap-8 py-10">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-40">{filterPanel}</div>
        </aside>

        <div className="min-w-0 flex-1">
          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse bg-white">
                  <div className="aspect-[4/3] bg-[#e8e2d5]" />
                  <div className="space-y-3 p-5">
                    <div className="h-5 w-3/4 bg-[#e8e2d5]" />
                    <div className="h-4 w-1/2 bg-[#e8e2d5]" />
                  </div>
                </div>
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((c) => (
                  <CottageCard key={c.id} cottage={c} />
                ))}
              </div>
              <Pagination basePath="/catalog" params={params} page={page} totalPages={totalPages} />
            </>
          ) : (
            <div className="py-20 text-center">
              <p className="font-display text-2xl text-[#1f1f1f]/60">Ничего не найдено</p>
              <p className="mt-2 text-sm text-[#1f1f1f]/40">Попробуйте изменить параметры фильтра</p>
              <button type="button" onClick={reset} className="btn-outline-brand mt-6">
                Сбросить фильтры
              </button>
            </div>
          )}
        </div>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute bottom-0 left-0 right-0 top-0 overflow-y-auto bg-[#f2f6f4] p-6 pb-24">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Фильтры</h2>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-11 w-11 items-center justify-center"
                aria-label="Закрыть"
              >
                <X size={24} />
              </button>
            </div>
            {filterPanel}
            <button type="button" onClick={() => setMobileOpen(false)} className="btn-brand fixed bottom-0 left-0 right-0 w-full">
              Показать {total} объектов
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
