import React from "react";
import { Link } from "react-router-dom";
import { AuthForm } from "@blurt/ui";
import { ROUTES } from "../routes.js";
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
      <header className={styles.brandBar}>
        <Link className={styles.brand} to={ROUTES.landing} aria-label="Blurt home">
          <img className={styles.logo} src="/logo.svg" width={44} height={44} alt="" />
          <span className={styles.name}>Blurt</span>
        </Link>
        <Link className={styles.homeLink} to={ROUTES.landing}>
          ← Home
        </Link>
      </header>

      <hr className={styles.rule} />

      <section className={styles.hero}>
        <h1 className={styles.title}>
          Welcome <em>back.</em>
        </h1>
        <p className={styles.authLead}>Sign in to catch thoughts before they disappear.</p>
      </section>

      <AuthForm
        email={email}
        password={password}
        error={error}
        onEmailChange={onEmailChange}
        onPasswordChange={onPasswordChange}
        onLogin={onLogin}
        onRegister={onRegister}
        onForgotPassword={onForgotPassword}
      />
    </main>
  );
}
