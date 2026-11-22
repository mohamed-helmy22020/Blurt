import React from "react";
import styles from "./PasswordResetRequestScreen.module.css";

export type PasswordResetRequestScreenProps = {
  email: string;
  onEmailChange: (value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  error?: string | undefined;
  status?: string | undefined;
};

export function PasswordResetRequestScreen({
  email,
  onEmailChange,
  onSubmit,
  onBack,
  error,
  status,
}: PasswordResetRequestScreenProps) {
  return (
    <div className={styles.wrap}>
      <h1>Reset password</h1>
      <input type="email" placeholder="Email" value={email} onChange={(e) => onEmailChange(e.target.value)} />
      {error ? <p className={styles.error}>{error}</p> : null}
      {status ? <p className={styles.status}>{status}</p> : null}
      <button type="button" onClick={onSubmit}>
        Send code
      </button>
      <button type="button" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
