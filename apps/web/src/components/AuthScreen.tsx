import React from "react";
import styles from "./AuthScreen.module.css";

export type AuthScreenProps = {
  email: string;
  password: string;
  error: string | null;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onLogin: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
};

export function AuthScreen({
  email,
  password,
  error,
  onEmailChange,
  onPasswordChange,
  onLogin,
  onRegister,
  onForgotPassword,
}: AuthScreenProps) {
  return (
    <main className={styles.authShell}>
      <h1 className={styles.wordmark}>Blurt</h1>
      <p className={styles.authLead}>A quiet place to catch thoughts before they disappear.</p>
      <div className={styles.authForm}>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Password</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            placeholder="At least 12 characters"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
          />
        </label>
        {error ? <p className={styles.error}>{error}</p> : null}
        <div className={styles.authActions}>
          <button type="button" className={styles.primaryButton} onClick={onLogin}>
            Log in
          </button>
          <button type="button" className={styles.secondaryButton} onClick={onRegister}>
            Create account
          </button>
        </div>
        <button type="button" className={styles.ghostButton} onClick={onForgotPassword}>
          Forgot password
        </button>
      </div>
    </main>
  );
}
