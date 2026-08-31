"use client";

import type { Route } from "next";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ComponentPropsWithoutRef, PropsWithChildren, ReactNode } from "react";

import { AuthProvider } from "@/features/core/auth/components/auth-provider";
import { authClient } from "@/features/core/auth/auth-client";
import { getQueryClient } from "@/lib/query-client";
import { Toaster } from "@/ui/sonner";

type AuthLinkProps = PropsWithChildren<
  { className?: string; href: string; to?: string } & Pick<
    ComponentPropsWithoutRef<"a">,
    "aria-disabled" | "tabIndex" | "onClick"
  >
>;

// `typedRoutes: true` narrows `next/link`'s `href` to known routes, but
// Better Auth UI's `Link` slot type takes a plain `string`. Auth routes are
// dynamic (`app/auth/[path]/page.tsx`) so they can't be statically typed.
function AuthLink({ href, to: _to, ...props }: AuthLinkProps) {
  return <NextLink href={href as Route} {...props} />;
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider
        authClient={authClient}
        redirectTo="/"
        emailAndPassword={{ requireEmailVerification: false }}
        navigate={({ to, replace }) =>
          replace ? router.replace(to as Route) : router.push(to as Route)
        }
        Link={AuthLink}
      >
        {children}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
