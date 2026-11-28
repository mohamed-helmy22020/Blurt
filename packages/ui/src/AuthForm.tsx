import React from "react";
import form from "./AuthForm.module.css";

export type AuthFormProps = {
  email: string;
  password: string;
  error: string | null;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onLogin: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
};

export function AuthForm({
  email,
  password,
  error,
  onEmailChange,
  onPasswordChange,
  onLogin,
  onRegister,
  onForgotPassword,
}: AuthFormProps) {
  return (
    <>
      <div className={form.authCard}>
        <label className={form.field}>
          <span className={form.label}>Email</span>
          <input
            className={form.input}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
          />
        </label>
        <label className={form.field}>
          <span className={form.label}>Password</span>
          <input
            className={form.input}
            type="password"
            autoComplete="current-password"
            placeholder="At least 12 characters"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
          />
        </label>
        {error ? <p className={form.error}>{error}</p> : null}
        <div className={form.authActions}>
          <button type="button" className={form.primaryButton} onClick={onLogin}>
            Log in
          </button>
          <button type="button" className={form.secondaryButton} onClick={onRegister}>
            Create account
          </button>
        </div>
        <button type="button" className={form.ghostButton} onClick={onForgotPassword}>
          Forgot password
        </button>
      </div>

      <p className={form.footnote}>Local-first. Your thoughts save on your device first.</p>
    </>
  );
}
