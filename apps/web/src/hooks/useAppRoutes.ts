import { useCallback, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { SettingsLegalPage } from "@blurt/ui";
import { resolveAppRoute, ROUTES, VIEW_TITLES } from "../routes.js";
import type { AuthState } from "./useAuthFlow.js";

export function useAppRoutes(authState: AuthState, authReady: boolean) {
  const location = useLocation();
  const navigate = useNavigate();
  const route = useMemo(
    () => resolveAppRoute(location.pathname, authState, authReady),
    [location.pathname, authState, authReady],
  );

  useEffect(() => {
    document.title = VIEW_TITLES[route.view];
  }, [route.view]);

  const openSettings = useCallback(() => {
    if (authState === "signed-in") navigate(ROUTES.settings);
  }, [authState, navigate]);

  const closeSettings = useCallback(() => {
    navigate(ROUTES.thoughts);
  }, [navigate]);

  const openLegal = useCallback((page: SettingsLegalPage) => {
    navigate(page === "privacy" ? ROUTES.privacy : ROUTES.terms);
  }, [navigate]);

  return { ...route, openSettings, closeSettings, openLegal };
}
