import React from "react";
import styles from "./EmptyState.module.css";

export function EmptyState() {
  return (
    <div className={styles.wrap}>
      <p className={styles.text}>Nothing yet. Type a thought above.</p>
    </div>
  );
}
