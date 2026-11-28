import type { AuthState } from "@blurt/core";

export const ROUTES = {
  landing: "/",
  auth: "/auth/",
  thoughts: "/thoughts/",
  settings: "/settings/",
  privacy: "/privacy-policy/",
  terms: "/terms/",
} as const;

export type AppRoute = keyof typeof ROUTES;

export type AppView =
  | "landing"
  | "privacy"
  | "terms"
  | "loading"
  | "auth"
  | "settings"
  | "thoughts";

export const VIEW_TITLES: Record<AppView, string> = {
  landing: "Blurt — Dump the thought. Move on.",
  privacy: "Privacy Policy — Blurt",
  terms: "Terms of Service — Blurt",
  loading: "Blurt",
  auth: "Blurt — Login / Signup",
  settings: "Blurt — Settings",
  thoughts: "Blurt — Thoughts",
};

export type ResolvedRoute = {
  view: AppView;
  redirect?: string;
};

function normalize(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed || "/";
}

export function matchesRoute(pathname: string, route: AppRoute): boolean {
  return normalize(pathname) === normalize(ROUTES[route]);
}

/** One place decides which view to show, and when auth state requires a redirect. */
export function resolveAppRoute(
  pathname: string,
  authState: AuthState,
  authReady: boolean,
): ResolvedRoute {
  if (matchesRoute(pathname, "privacy")) return { view: "privacy" };
  if (matchesRoute(pathname, "terms")) return { view: "terms" };
  if (!authReady) return { view: "loading" };
  if (matchesRoute(pathname, "landing")) return { view: "landing" };

  if (authState !== "signed-in") {
    return matchesRoute(pathname, "auth")
      ? { view: "auth" }
      : { view: "auth", redirect: ROUTES.auth };
  }
  if (matchesRoute(pathname, "auth")) return { view: "thoughts", redirect: ROUTES.thoughts };

  return { view: matchesRoute(pathname, "settings") ? "settings" : "thoughts" };
}
