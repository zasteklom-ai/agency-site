import { describe, expect, it } from "vitest";
import { buildRobotsTxt, seoRoutes, YANDEX_VERIFICATION_CODE } from "../routes/seo";
import { assertValidImageBytes, sniffImageFormat } from "./image-variants";
import { splitHoistedHead } from "./render-page";

describe("buildRobotsTxt", () => {
  const txt = buildRobotsTxt("https://goroda-mira.ru");

  it("закрывает админку, API, сортировки и поиск, но не пагинацию", () => {
    expect(txt).toContain("Disallow: /admin");
    expect(txt).toContain("Disallow: /api/");
    expect(txt).toContain("Disallow: /*?sort=");
    expect(txt).toContain("Disallow: /*?search=");
    expect(txt).not.toContain("Disallow: /*?page=");
    expect(txt).not.toContain("Disallow: /catalog?");
  });

  it("содержит Sitemap и Clean-param для меток", () => {
    expect(txt).toContain("Sitemap: https://goroda-mira.ru/sitemap.xml");
    expect(txt).toContain("Clean-param: utm_source");
  });
});

describe("верификация Яндекс.Вебмастера", () => {
  it("отдаёт HTML с кодом по пути /yandex_<code>.html", async () => {
    const res = await seoRoutes.request(`/yandex_${YANDEX_VERIFICATION_CODE}.html`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain(`Verification: ${YANDEX_VERIFICATION_CODE}`);
  });

  it("не отвечает на чужие коды верификации", async () => {
    const res = await seoRoutes.request("/yandex_0000000000000000.html");
    expect(res.status).toBe(404);
  });
});

describe("image-variants", () => {
  it("определяет формат по magic bytes и отклоняет не-изображения", () => {
    expect(sniffImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(sniffImageFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniffImageFormat(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(() => assertValidImageBytes(new TextEncoder().encode("not an image"))).toThrowError(/JPEG, PNG или WebP/);
  });
});

describe("splitHoistedHead", () => {
  it("отделяет поднятые React 19 head-теги от тела документа", () => {
    const html = '<title>T</title><meta name="description" content="D"/><link rel="canonical" href="https://x.ru/"/><div class="page"><h1>H1</h1></div>';
    const { head, body } = splitHoistedHead(html);
    expect(head).toBe('<title>T</title><meta name="description" content="D"/><link rel="canonical" href="https://x.ru/"/>');
    expect(body).toBe('<div class="page"><h1>H1</h1></div>');
  });
});
