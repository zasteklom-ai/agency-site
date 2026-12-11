import "@/lib/logger";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import superjson from "superjson";
import type { DehydratedState } from "@tanstack/react-query";
import "./index.css";
import { TRPCProvider } from "@/providers/trpc";
import { initAnalytics } from "@/lib/analytics";
import App from "./App.tsx";

initAnalytics();

const container = document.getElementById("root")!;
const dehydratedState = window.__SSR_STATE__
  ? (superjson.deserialize(window.__SSR_STATE__ as Parameters<typeof superjson.deserialize>[0]) as DehydratedState)
  : undefined;

hydrateRoot(
  container,
  <StrictMode>
    <BrowserRouter>
      <TRPCProvider dehydratedState={dehydratedState}>
        <App />
      </TRPCProvider>
    </BrowserRouter>
  </StrictMode>,
);
