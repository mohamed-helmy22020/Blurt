import React, { useState } from "react";
import { Link } from "react-router-dom";
import styles from "./LandingPage.module.css";

type LandingDemoProps = {
  appHref: string;
  signedIn: boolean;
};

export function LandingDemo({ appHref, signedIn }: LandingDemoProps) {
  const [thought, setThought] = useState("");
  const [slips, setSlips] = useState<string[]>([]);

  function addSlip() {
    const text = thought.trim();
    if (!text) return;
    setSlips((previous) => [text, ...previous]);
    setThought("");
  }

  return (
    <div className={styles.capture}>
      <label htmlFor="thought">Try the feeling</label>
      <textarea
        id="thought"
        className={styles.input}
        placeholder="Just blurt it out…"
        value={thought}
        onChange={(event) => setThought(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") addSlip();
        }}
      />
      <div className={styles.row}>
        <button type="button" className={styles.button} onClick={addSlip}>Blurt it</button>
        <span className={styles.hint}>
          Demo only — <Link to={appHref}>{signedIn ? "open Thoughts" : "sign in"}</Link> to save for real.
        </span>
      </div>
      <ul className={styles.slips}>
        {slips.map((slip, index) => (
          <li className={styles.slip} key={`${index}-${slip}`}>
            {slip}
            <small>saved just now · demo only</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
