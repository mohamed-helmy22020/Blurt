import React from "react";
import styles from "./PasswordResetConfirmScreen.module.css";

export type PasswordResetConfirmScreenProps = {
  code: string;
  onCodeChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  error?: string | undefined;
  status?: string | undefined;
};

export function PasswordResetConfirmScreen({
  code,
  onCodeChange,
  password,
  onPasswordChange,
  onSubmit,
  onBack,
  error,
  status,
}: PasswordResetConfirmScreenProps) {
  return (
    <div className={styles.wrap}>
      <h1>Confirm reset</h1>
      <input type="text" placeholder="6-digit code" value={code} onChange={(e) => onCodeChange(e.target.value)} />
      <input
        type="password"
        placeholder="New password (min 12 chars)"
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
      />
      {error ? <p className={styles.error}>{error}</p> : null}
      {status ? <p className={styles.status}>{status}</p> : null}
      <button type="button" onClick={onSubmit}>
        Reset password
      </button>
      <button type="button" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
