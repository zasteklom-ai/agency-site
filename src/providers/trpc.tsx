import { createTRPCReact } from "@trpc/react-query";
import {
  HydrationBoundary,
  QueryClientProvider,
  type DehydratedState,
  type QueryClient,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { AppRouter } from "../../api/router";
import { createTrpcClient, makeQueryClient, type TrpcClient } from "@/lib/trpc-client";

export const trpc = createTRPCReact<AppRouter>();

export function TRPCProvider({
  children,
  queryClient: externalQueryClient,
  trpcClient: externalTrpcClient,
  dehydratedState,
}: {
  children: ReactNode;
  queryClient?: QueryClient;
  trpcClient?: TrpcClient;
  dehydratedState?: DehydratedState | null;
}) {
  const [browserQueryClient] = useState(() => makeQueryClient());
  const [browserTrpcClient] = useState(() => createTrpcClient("/api/trpc"));

  const queryClient = externalQueryClient ?? browserQueryClient;
  const trpcClient = externalTrpcClient ?? browserTrpcClient;

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
