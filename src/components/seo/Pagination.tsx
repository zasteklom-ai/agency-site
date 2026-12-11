import { Link } from "react-router";

function buildPageUrl(basePath: string, params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params);
  if (page <= 1) next.delete("page");
  else next.set("page", String(page));
  const qs = next.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({
  basePath,
  params,
  page,
  totalPages,
}: {
  basePath: string;
  params: URLSearchParams;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const pages: (number | "…")[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  if (start > 1) pages.push(1);
  if (start > 2) pages.push("…");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push("…");
  if (end < totalPages) pages.push(totalPages);

  const linkCls = "flex h-10 min-w-10 items-center justify-center border border-[#d8dcd9] px-3 text-sm transition-colors hover:border-[#1f7567] hover:text-[#1f7567]";

  return (
    <nav aria-label="Пагинация" className="mt-12 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link to={buildPageUrl(basePath, params, page - 1)} rel="prev" className={linkCls} aria-label="Предыдущая страница">
          ←
        </Link>
      )}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`dots-${i}`} className="px-2 text-sm text-[#1f1f1f]/40">
            …
          </span>
        ) : (
          <Link
            key={p}
            to={buildPageUrl(basePath, params, p)}
            aria-current={p === page ? "page" : undefined}
            className={
              p === page
                ? "flex h-10 min-w-10 items-center justify-center bg-[#1f7567] px-3 text-sm text-white"
                : linkCls
            }
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages && (
        <Link to={buildPageUrl(basePath, params, page + 1)} rel="next" className={linkCls} aria-label="Следующая страница">
          →
        </Link>
      )}
    </nav>
  );
}
