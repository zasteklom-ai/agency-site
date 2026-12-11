import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { SITE_URL } from "@contracts/site";
import { safeJsonLd } from "@contracts/cottage-seo";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.to ? { item: `${SITE_URL}${item.to}` } : {}),
    })),
  };

  return (
    <nav aria-label="Хлебные крошки" className="text-sm text-[#1f1f1f]/55">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={14} className="text-[#1f1f1f]/30" />}
            {item.to ? (
              <Link to={item.to} className="transition-colors hover:text-[#1f7567]">
                {item.label}
              </Link>
            ) : (
              <span className="text-[#1f1f1f]/80" aria-current="page">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
