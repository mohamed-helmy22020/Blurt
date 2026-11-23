import { useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { store } from "../store.js";

export type ResetMode = "none" | "request" | "confirm";
export type AuthState = ReturnType<typeof store.getAuthState>;
type Setter<T> = Dispatch<SetStateAction<T>>;

export function useAuthFlow(setAuthState: Setter<AuthState>, refresh: () => Promise<void>) {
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
      const detail = err instanceof Error ? err.message : "";
      setError(mode === "login"
        ? `Couldn't sign in. ${detail || "Check your email and password."}`
        : `Couldn't create your account. ${detail || "Please try again."}`);
      return;
    }
    setAuthState(store.getAuthState());
    try {
      await refresh();
    } catch (err) {
      setError(`Signed in, but couldn't load your thoughts: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }, [email, password, refresh, setAuthState]);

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
      await store.requestPasswordReset(email);
      setResetMode("confirm");
    } catch {
      setError("Couldn't send reset code. Please try again.");
    }
  }, [email]);

  const confirmReset = useCallback(async () => {
    setError(null);
    try {
      await store.confirmPasswordReset(email, resetCode, resetPassword);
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
