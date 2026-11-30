import React from "react";
import sessionStyles from "./SettingsScreen.sessions.module.css";
import type { SessionView } from "./SettingsScreen.js";

export type SettingsSessionsProps = {
  sessions: SessionView[];
  onRevoke: (id: string) => void;
};

export function SettingsSessions({ sessions, onRevoke }: SettingsSessionsProps) {
  return (
    <ul className={sessionStyles.list}>
      {sessions.map((s) => (
        <li key={s.id} className={sessionStyles.session}>
          <span>
            {s.userAgent}
            {s.current ? <span className={sessionStyles.current}>Current</span> : null}
          </span>
          <span className={sessionStyles.meta}>last used {new Date(s.lastUsedAt).toLocaleString()}</span>
          {s.current ? null : (
            <button type="button" onClick={() => onRevoke(s.id)}>
              Revoke
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
