import React, { useState } from "react";
import styles from "./SettingsScreen.module.css";
import controlStyles from "./SettingsScreen.controls.module.css";

export type SettingsDeleteAccountProps = {
  onDelete?: ((password: string) => void | Promise<void>) | undefined;
  error?: string | null | undefined;
};

export function SettingsDeleteAccount({ onDelete, error }: SettingsDeleteAccountProps) {
  const [password, setPassword] = useState("");
  if (!onDelete) return null;

  return (
    <section className={controlStyles.delete}>
      <h2>Delete account</h2>
      <p className={styles.row}>
        This permanently deletes your account, thoughts, sessions, and local data. This cannot be undone.
      </p>
      <label className={styles.row} htmlFor="delete-account-password">
        <span>Confirm with your password</span>
        <input
          id="delete-account-password"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error ? <p className={controlStyles.error}>{error}</p> : null}
      <button type="button" className={controlStyles.danger} onClick={() => void onDelete(password)}>
        Delete account
      </button>
    </section>
  );
}
