import React, { useRef, useState } from "react";
import styles from "./CaptureBox.module.css";

export type CaptureBoxProps = {
  onSave: (text: string) => void;
  disabled?: boolean;
};

export function CaptureBox({ onSave, disabled }: CaptureBoxProps) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (text.trim()) {
        onSave(text);
        setText("");
        ref.current?.focus();
      }
    }
  };

  return (
    <div className={styles.wrap}>
      <textarea
        ref={ref}
        className={styles.box}
        value={text}
        maxLength={10000}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Blurt a thought…"
        autoFocus
      />
      <button
        type="button"
        className={styles.save}
        disabled={disabled || !text.trim()}
        onClick={() => {
          if (text.trim()) {
            onSave(text);
            setText("");
            ref.current?.focus();
          }
        }}
      >
        Save
      </button>
    </div>
  );
}
