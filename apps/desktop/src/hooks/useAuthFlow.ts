import { useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { store } from "../store.js";
import type { AuthState } from "./useDesktopSettings.js";

export type ResetMode = "none" | "request" | "confirm";

type Setter<T> = Dispatch<SetStateAction<T>>;

export function useAuthFlow(
  setAuthState: Setter<AuthState>,
  setSnapshotProgress: Setter<number | null>,
  refresh: () => Promise<void>,
) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState<ResetMode>("none");
  const [resetCode, setResetCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");

  const clearCredentials = useCallback(() => {
    setEmail("");
    setPassword("");
    setError(null);
    setResetMode("none");
    setResetCode("");
    setResetPassword("");
  }, []);

  const handleAuth = useCallback(async (mode: "login" | "register") => {
    setError(null);
    try {
      if (mode === "login") await store.login(email, password);
      else await store.register(email, password);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(mode === "login"
        ? `Couldn't sign in. ${message || "Check your email and password."}`
        : `Couldn't create your account. ${message || "Please try again."}`);
      return;
    }
    setAuthState(store.getAuthState());
    setSnapshotProgress(0);
    try {
      await store.downloadSnapshot?.((done) => setSnapshotProgress(done));
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(`Signed in, but couldn't load your thoughts: ${message}`);
    } finally {
      setSnapshotProgress(null);
    }
  }, [email, password, refresh, setAuthState, setSnapshotProgress]);

  const openResetRequest = useCallback(() => {
    setError(null);
    setResetCode("");
    setResetPassword("");
    setResetMode("request");
  }, []);

  const closeReset = useCallback(() => {
    setError(null);
    setResetCode("");
    setResetPassword("");
    setResetMode("none");
  }, []);

  const requestReset = useCallback(async () => {
    setError(null);
    try {
      await store.requestPasswordReset?.(email);
      setResetMode("confirm");
    } catch {
      setError("Couldn't send reset code. Please try again.");
    }
  }, [email]);

  const confirmReset = useCallback(async () => {
    setError(null);
    try {
      await store.confirmPasswordReset?.(email, resetCode, resetPassword);
      setResetMode("none");
      setResetCode("");
      setResetPassword("");
    } catch {
      setError("Couldn't reset your password. Check the code and try again.");
    }
  }, [email, resetCode, resetPassword]);

  return {
    email, setEmail, password, setPassword, error, setError,
    resetMode, setResetMode, resetCode, setResetCode, resetPassword, setResetPassword,
    handleAuth, requestReset, confirmReset, clearCredentials,
    openResetRequest, closeReset,
  };
}
