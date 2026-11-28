import React, { useRef, useState } from "react";
import styles from "./CaptureBox.module.css";

export type CaptureBoxProps = {
  onSave: (text: string) => Promise<void> | void;
  disabled?: boolean;
};

export function CaptureBox({ onSave, disabled }: CaptureBoxProps) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const submitSave = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(text);
      setText("");
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 600);
      ref.current?.focus();
    } catch {
      // Preserve the text on failure.
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submitSave();
    }
  };

  return (
    <div className={styles.wrap}>
      <label className={styles.label} htmlFor="blurt-capture">
        New thought
      </label>
      <textarea
        id="blurt-capture"
        ref={ref}
        className={styles.box}
        value={text}
        maxLength={10000}
        disabled={disabled || saving}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Blurt a thought…"
        autoFocus
      />
      <div className={styles.row}>
        <button
          type="button"
          className={`${styles.save} ${justSaved ? styles.pulsing : ""}`}
          disabled={disabled || saving || !text.trim()}
          onClick={() => void submitSave()}
        >
          Save
        </button>
        <span className={styles.hint}>Ctrl / ⌘ + Enter to save</span>
      </div>
    </div>
  );
}
