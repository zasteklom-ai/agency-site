import { httpBatchLink } from "@trpc/client";
import { QueryClient } from "@tanstack/react-query";
import superjson from "superjson";
import { trpc } from "@/providers/trpc";
import { ADMIN_TOKEN_KEY } from "@/lib/admin-token";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function createTrpcClient(url: string) {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url,
        transformer: superjson,
        headers() {
          if (typeof window === "undefined") return {};
          const token = sessionStorage.getItem(ADMIN_TOKEN_KEY);
          return token ? { authorization: `Bearer ${token}` } : {};
        },
        fetch(input, init) {
          return globalThis.fetch(input, {
            ...(init ?? {}),
            credentials: "include",
          });
        },
      }),
    ],
  });
}

export type TrpcClient = ReturnType<typeof createTrpcClient>;
