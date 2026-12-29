import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "node:fs";
import path from "node:path";
import { TRPCError } from "@trpc/server";
import { log } from "./logger";
import { env } from "./env";
import { SITE_URL } from "@contracts/site";
import { resolvePublicPage } from "./page-resolver";
import { renderPage } from "./render-page";

type App = Hono<{ Bindings: HttpBindings }>;

const FALLBACK_HEAD = `<title>Города Мира — аренда коттеджей посуточно в СПб и Ленобласти</title>
    <meta name="description" content="Аренда коттеджей посуточно в Санкт-Петербурге и Ленинградской области для отдыха, свадеб и праздников. Бани, бассейны, купели. Без комиссии." />
    <link rel="canonical" href="https://goroda-mira.ru/" />`;

let cachedTemplate: string | null = null;

function loadTemplate(indexPath: string): string {
  if (cachedTemplate == null || process.env.NODE_ENV !== "production") {
    cachedTemplate = fs.readFileSync(indexPath, "utf-8");
  }
  return cachedTemplate;
}

function injectTemplate(template: string, head: string, body: string): string {
  return template
    .replace("<!--ssr-head-->", () => head)
    .replace("<!--ssr-body-->", () => body);
}

export function serveStaticFiles(app: App) {
  const distPath = path.resolve(import.meta.dirname, "../dist/public");
  const indexPath = path.resolve(distPath, "index.html");

  app.use("*", async (c, next) => {
    const url = new URL(c.req.url);
    const hostHeader = (c.req.header("host") ?? url.hostname).split(":")[0].toLowerCase();

    if (hostHeader.startsWith("www.")) {
      const bareHost = hostHeader.slice(4);
      const isLocal = bareHost === "localhost" || bareHost === "127.0.0.1";
      const origin = isLocal
        ? `${url.protocol}//${bareHost}${url.port ? `:${url.port}` : ""}`
        : new URL(env.siteUrl || SITE_URL).origin;
      return c.redirect(`${origin}${url.pathname}${url.search}`, 301);
    }
    await next();
  });

  // Обработчик страниц стоит ДО serveStatic: иначе serveStatic отдал бы сырой
  // index.html для "/" без серверного рендера. Запросы с Accept: */* (ЯндексБот,
  // Googlebot, curl) обрабатываются здесь же и получают полноценный HTML 200/404.
  app.use("*", async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    const url = new URL(c.req.url);
    const { pathname } = url;
    if (pathname.startsWith("/api/")) return next();

    const lastSegment = pathname.split("/").pop() ?? "";
    if (/\.[a-z0-9]{1,8}$/i.test(lastSegment) && !lastSegment.endsWith(".html")) {
      return next();
    }

    const template = loadTemplate(indexPath);
    c.header("Cache-Control", "no-cache");
    try {
      const resolved = await resolvePublicPage(pathname);
      if (resolved.kind === "redirect") {
        return c.redirect(`${resolved.pathname}${url.search}`, 301);
      }

      const { head, body } = await renderPage(c.req.raw);
      const status = resolved.kind === "not-found" ? 404 : 200;
      return c.html(injectTemplate(template, head, body), status);
    } catch (err) {
      if (err instanceof TRPCError && err.code === "NOT_FOUND") {
        const { head, body } = await renderPage(new Request(`${url.origin}/__not_found__`));
        return c.html(injectTemplate(template, head, body), 404);
      }
      log.error("ssr render failed", {
        path: pathname,
        error: err instanceof Error ? err.message : String(err),
      });
      return c.html(injectTemplate(template, FALLBACK_HEAD, ""), 500);
    }
  });

  app.use(
    "*",
    serveStatic({
      root: "./dist/public",
      onFound: (filePath, c) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          c.header("Cache-Control", "public, max-age=31536000, immutable");
        } else if (/\.(?:jpg|jpeg|png|webp|avif|svg|woff2?)$/i.test(filePath)) {
          c.header("Cache-Control", "public, max-age=2592000");
        } else {
          c.header("Cache-Control", "no-cache");
        }
      },
    }),
  );

  app.notFound((c) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") {
      return c.json({ error: "Not Found" }, 404);
    }
    return c.body(null, 404);
  });
}
