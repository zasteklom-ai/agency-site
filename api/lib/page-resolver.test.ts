import { beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { cottages } from "@db/schema";
import { getDb } from "../queries/connection";
import { resolvePublicPage } from "./page-resolver";
import { renderPage } from "./render-page";

describe("resolvePublicPage (реальная БД)", () => {
  let activeId = 0;
  let activeSlug = "";
  let hiddenId = 0;

  beforeAll(async () => {
    const db = getDb();
    const [active] = await db
      .select({ id: cottages.id, slug: cottages.slug })
      .from(cottages)
      .where(eq(cottages.status, "active"))
      .orderBy(asc(cottages.id))
      .limit(1);
    activeId = active!.id;
    activeSlug = active!.slug!;

    const [hidden] = await db
      .select({ id: cottages.id })
      .from(cottages)
      .where(eq(cottages.status, "hidden"))
      .limit(1);
    hiddenId = hidden?.id ?? -1;
  });

  it("отдаёт 200 на статические страницы и 301 на trailing slash", async () => {
    expect(await resolvePublicPage("/catalog")).toEqual({ kind: "ok", status: 200, pathname: "/catalog" });
    expect(await resolvePublicPage("/catalog/")).toEqual({ kind: "redirect", status: 301, pathname: "/catalog" });
    expect(await resolvePublicPage("/index.html")).toEqual({ kind: "redirect", status: 301, pathname: "/" });
    expect(await resolvePublicPage("/privacy")).toMatchObject({ status: 200 });
    expect(await resolvePublicPage("/oferta")).toMatchObject({ status: 200 });
  });

  it("отдаёт 404 на мусорные URL и несуществующие объекты", async () => {
    expect(await resolvePublicPage("/some-garbage")).toEqual({ kind: "not-found", status: 404 });
    expect(await resolvePublicPage("/cottage/99999999")).toEqual({ kind: "not-found", status: 404 });
    expect(await resolvePublicPage("/cottages/no-such-cottage-slug")).toEqual({ kind: "not-found", status: 404 });
  });

  it("редиректит со старого числового URL на slug и скрывает неактивные объекты", async () => {
    expect(await resolvePublicPage(`/cottage/${activeId}`)).toEqual({
      kind: "redirect",
      status: 301,
      pathname: `/cottages/${activeSlug}`,
    });
    expect(await resolvePublicPage(`/cottages/${activeSlug}`)).toEqual({
      kind: "ok",
      status: 200,
      pathname: `/cottages/${activeSlug}`,
    });
    if (hiddenId > 0) {
      expect(await resolvePublicPage(`/cottage/${hiddenId}`)).toEqual({ kind: "not-found", status: 404 });
    }
  });

  it("соблюдает правило минимум 3 объектов на посадочную", async () => {
    expect(await resolvePublicPage("/cottages-s-banej")).toMatchObject({ status: 200 });
    // В локальной БД в Кингисеппском районе 1 объект — страница не публикуется
    expect(await resolvePublicPage("/cottages-kingiseppskiy-rayon")).toEqual({ kind: "not-found", status: 404 });
  });

  it("находит партнёрскую площадку dranishniki", async () => {
    expect(await resolvePublicPage("/partners/dranishniki")).toMatchObject({ status: 200 });
    expect(await resolvePublicPage("/partners/missing-partner")).toEqual({ kind: "not-found", status: 404 });
  });

  it("SSR возвращает заполненные head и body с canonical, H1 и JSON-LD", async () => {
    const req = new Request(`https://goroda-mira.ru/cottages/${activeSlug}`, {
      headers: { accept: "*/*" },
    });
    const { head, body } = await renderPage(req);
    expect(head).toContain("<title>");
    expect(head).toContain('rel="canonical" href="https://goroda-mira.ru/cottages/');
    expect(head).toContain('name="description"');
    expect(body).toContain("<h1");
    expect(body).toContain("application/ld+json");
    expect(body).toContain("window.__SSR_STATE__");
  });

  it("SSR посадочной содержит ItemList и FAQPage", async () => {
    const { head, body } = await renderPage(new Request("https://goroda-mira.ru/cottages-s-banej"));
    expect(head).toContain("Снять коттедж с баней");
    expect(body).toContain('"@type":"ItemList"');
    expect(body).toContain('"@type":"FAQPage"');
    expect(body).toContain("yandex.ru/map-widget");
  });
});
