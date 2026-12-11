import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { dehydrate, type QueryClient } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import superjson from "superjson";
import App from "@/App";
import { TRPCProvider, trpc } from "@/providers/trpc";
import { createTrpcClient, makeQueryClient } from "@/lib/trpc-client";
import { appRouter } from "../router";
import type { TrpcContext } from "../context";
import { safeJsonLd } from "@contracts/cottage-seo";
import { CATALOG_PAGE_SIZE } from "@contracts/site";
import { parseCatalogQuery } from "@contracts/catalog";
import { resolveSiteUrl } from "./env";

const HOISTED_HEAD_RE = /^(<title>[\s\S]*?<\/title>|<meta\s[^>]*?>|<link\s[^>]*?>)/;

export function splitHoistedHead(rendered: string): { head: string; body: string } {
  let offset = 0;
  let head = "";
  while (offset < rendered.length) {
    const match = rendered.slice(offset).match(HOISTED_HEAD_RE);
    if (!match) break;
    head += match[1];
    offset += match[1].length;
  }
  return { head, body: rendered.slice(offset) };
}

function intParam(value: string | null, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

async function prefetchRoute(
  queryClient: QueryClient,
  caller: ReturnType<typeof appRouter.createCaller>,
  pathname: string,
  params: URLSearchParams,
): Promise<void> {
  const prefetch = <TInput, TOutput>(
    key: readonly unknown[],
    fn: (input: TInput) => Promise<TOutput>,
    input: TInput,
  ) =>
    queryClient.prefetchQuery({
      queryKey: key,
      queryFn: () => fn(input),
    });

  if (pathname === "/") {
    await Promise.all([
      prefetch(getQueryKey(trpc.cottages.featured, { limit: 6 }, "query"), caller.cottages.featured, { limit: 6 }),
      prefetch(getQueryKey(trpc.cottages.list, { limit: 1 }, "query"), caller.cottages.list, { limit: 1 }),
      prefetch(getQueryKey(trpc.cottages.landings, undefined, "query"), caller.cottages.landings, undefined),
    ]);
    return;
  }

  if (pathname === "/catalog") {
    const listInput = parseCatalogQuery(params);
    await Promise.all([
      prefetch(getQueryKey(trpc.cottages.districts, undefined, "query"), caller.cottages.districts, undefined),
      prefetch(getQueryKey(trpc.cottages.list, listInput, "query"), caller.cottages.list, listInput),
    ]);
    return;
  }

  const cottageMatch = pathname.match(/^\/cottages\/(.+)$/);
  if (cottageMatch) {
    const slug = cottageMatch[1];
    const cottage = await caller.cottages.bySlug({ slug });
    queryClient.setQueryData(getQueryKey(trpc.cottages.bySlug, { slug }, "query"), cottage);
    await Promise.all([
      prefetch(getQueryKey(trpc.cottages.similar, { cottageId: cottage.id, limit: 6 }, "query"), caller.cottages.similar, { cottageId: cottage.id, limit: 6 }),
      prefetch(getQueryKey(trpc.reviews.list, { cottageId: cottage.id, limit: 6 }, "query"), caller.reviews.list, { cottageId: cottage.id, limit: 6 }),
    ]);
    return;
  }

  const landingMatch = pathname.match(/^\/cottages-(.+)$/);
  if (landingMatch) {
    const slug = landingMatch[1];
    const page = intParam(params.get("page"), 1);
    const landingInput = { slug, limit: CATALOG_PAGE_SIZE, offset: (page - 1) * CATALOG_PAGE_SIZE };
    await Promise.all([
      prefetch(getQueryKey(trpc.cottages.landing, landingInput, "query"), caller.cottages.landing, landingInput),
      prefetch(getQueryKey(trpc.cottages.landings, undefined, "query"), caller.cottages.landings, undefined),
    ]);
    return;
  }

  if (pathname === "/partners") {
    await prefetch(getQueryKey(trpc.partners.list, undefined, "query"), caller.partners.list, undefined);
    return;
  }

  const partnerMatch = pathname.match(/^\/partners\/(.+)$/);
  if (partnerMatch) {
    const slug = partnerMatch[1];
    await prefetch(getQueryKey(trpc.partners.bySlug, { slug }, "query"), caller.partners.bySlug, { slug });
    return;
  }

  if (pathname === "/reviews") {
    const input = { agencyOnly: true, limit: 50 };
    await prefetch(getQueryKey(trpc.reviews.list, input, "query"), caller.reviews.list, input);
  }
}

export async function renderPage(req: Request) {
  const url = new URL(req.url);
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  const origin = resolveSiteUrl(req);

  const queryClient = makeQueryClient();
  const ctx: TrpcContext = { req, resHeaders: new Headers() };
  const caller = appRouter.createCaller(ctx);
  const trpcClient = createTrpcClient(`${origin}/api/trpc`);

  await prefetchRoute(queryClient, caller, pathname, url.searchParams);

  const dehydratedState = dehydrate(queryClient);
  const rendered = renderToString(
    <StaticRouter location={pathname + url.search}>
      <TRPCProvider queryClient={queryClient} trpcClient={trpcClient} dehydratedState={dehydratedState}>
        <App />
      </TRPCProvider>
    </StaticRouter>,
  );

  const { head, body } = splitHoistedHead(rendered);
  const stateScript = `<script>window.__SSR_STATE__=${safeJsonLd(superjson.serialize(dehydratedState))}</script>`;

  return { head, body: body + stateScript };
}
