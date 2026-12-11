import { SITE_URL } from "@contracts/site";
import { safeJsonLd } from "@contracts/cottage-seo";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_SIZE,
  SEO_LIMITS,
  truncateToWord,
} from "@contracts/seo";

export interface OgImageSize {
  width: number;
  height: number;
}

export function PageMeta({
  title,
  description,
  path,
  image,
  imageSize,
  type = "website",
  noindex = false,
  jsonLd,
}: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  // Реальный размер og:image — для og:image:width/height: мессенджеры
  // (WhatsApp, Telegram) без них кропают превью непредсказуемо.
  imageSize?: OgImageSize | null;
  type?: "website" | "article";
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}) {
  // Лимиты и подрезка по границе слова — из центрального SEO-конфига.
  const finalTitle = truncateToWord(title, SEO_LIMITS.title);
  const finalDescription = truncateToWord(description, SEO_LIMITS.description);
  const canonical = `${SITE_URL}${path === "/" ? "/" : path.replace(/\/+$/, "")}`;
  const ogImage = image
    ? image.startsWith("http")
      ? image
      : `${SITE_URL}${image}`
    : `${SITE_URL}${DEFAULT_OG_IMAGE}`;
  // Размер известен для картинки по умолчанию; для чужой — только если страница передала.
  const ogSize = imageSize ?? (image ? null : DEFAULT_OG_IMAGE_SIZE);

  return (
    <>
      <title>{finalTitle}</title>
      <meta name="description" content={finalDescription} />
      <link rel="canonical" href={canonical} />
      {noindex ? <meta name="robots" content="noindex, follow" /> : null}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="Города Мира" />
      <meta property="og:title" content={finalTitle} />
      <meta property="og:description" content={finalDescription} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      {ogSize ? (
        <>
          <meta property="og:image:width" content={String(ogSize.width)} />
          <meta property="og:image:height" content={String(ogSize.height)} />
        </>
      ) : null}
      <meta property="og:image:alt" content={finalTitle} />
      <meta property="og:locale" content="ru_RU" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={finalTitle} />
      <meta name="twitter:description" content={finalDescription} />
      <meta name="twitter:image" content={ogImage} />
      {jsonLd
        ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).map((schema, i) => (
            <script
              key={i}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
            />
          ))
        : null}
    </>
  );
}
