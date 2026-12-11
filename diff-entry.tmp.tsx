import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import superjson from "superjson";
import App from "@/App";
import { TRPCProvider } from "@/providers/trpc";
import { makeQueryClient } from "@/lib/trpc-client";
import { renderPage, splitHoistedHead } from "./api/lib/render-page";

export async function diffRoute(url: string) {
  process.env.TZ = "UTC";
  const req = new Request(url);
  const { body } = await renderPage(req);
  const stateJson = body.match(/window\.__SSR_STATE__=(.*)<\/script>/)?.[1] ?? "null";
  const state = superjson.deserialize(JSON.parse(stateJson));
  process.env.TZ = "Europe/Moscow";
  const path = new URL(url).pathname + new URL(url).search;
  const qc = makeQueryClient();
  const rawClient = renderToString(
    <StaticRouter location={path}>
      <TRPCProvider queryClient={qc} dehydratedState={state}>
        <App />
      </TRPCProvider>
    </StaticRouter>,
  );
  const b = splitHoistedHead(rawClient).body;
  const clean = (s: string) => s.replace(/<script>window\.__SSR_STATE__=.*<\/script>/, "");
  const a = clean(body);
  const diffs: string[] = [];
  let curA = a, curB = b;
  for (let k = 0; k < 3 && curA !== curB; k++) {
    let i = 0;
    while (i < Math.min(curA.length, curB.length) && curA[i] === curB[i]) i++;
    diffs.push(`DIFF #${k}:\nSERVER: ${curA.slice(Math.max(0, i - 80), i + 160)}\nCLIENT: ${curB.slice(Math.max(0, i - 80), i + 160)}`);
    curA = curA.slice(i + 160);
    curB = curB.slice(i + 160);
  }
  return { same: a === b, diffs };
}
