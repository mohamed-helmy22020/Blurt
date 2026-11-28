import React from "react";
import { Link } from "react-router-dom";
import { BRAND_TAGLINE, resolveTheme, setThemePreference, useThemePreference } from "@blurt/ui";
import { ROUTES } from "../routes.js";
import { LandingDemo } from "./LandingDemo.js";
import styles from "./LandingPage.module.css";

type LandingPageProps = { signedIn: boolean };

const FEATURES = [
  { title: "Quick capture", body: "Open a mini capture window from the tray or a global shortcut, type, done." },
  { title: "Local-first", body: "Thoughts save on your device first, then sync when you’re signed in and online." },
  { title: "No structure", body: "No titles, no folders to fill in. A thought is a thought." },
  { title: "Take it with you", body: "Export your notes as JSON, Markdown, or plain text." },
  { title: "Your account, your notes", body: "Switching accounts clears the previous account’s local data." },
  { title: "Quiet by design", body: "A paper-and-ink desktop app that doesn’t shout for attention." },
];

const STEPS = [
  { title: "Blurt it", body: "open the capture window and type the thought." },
  { title: "It’s saved", body: "locally, as a new note, right away." },
  { title: "Find it later", body: "it’s there when you need it, and exportable when you want it out." },
];

export function LandingPage({ signedIn }: LandingPageProps) {
  const preference = useThemePreference();
  const isDark = resolveTheme(preference) === "dark";
  const appHref = signedIn ? ROUTES.thoughts : ROUTES.auth;
  const appLabel = signedIn ? "Thoughts" : "Login/Signup";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <img src="/logo.svg" width={44} height={44} alt="Blurt logo" />
        <span className={styles.name}>Blurt</span>
        <span className={styles.tag}>{BRAND_TAGLINE}</span>
        <button
          type="button"
          className={styles.themeToggle}
          aria-label="Toggle dark mode"
          onClick={() => setThemePreference(isDark ? "light" : "dark")}
        >
          {isDark ? "Light" : "Dark"}
        </button>
        <Link className={styles.appLink} to={appHref}>{appLabel}</Link>
      </header>

      <hr className={styles.rule} />

      <section className={styles.hero}>
        <h1 className={styles.title}>Dump the thought.<br /><em>Move on.</em></h1>
        <p className={styles.lede}>
          Blurt is a local-first thought-capture app. No titles, no structure — just dump a
          thought in a textbox and it saves as a new note.
        </p>
        <div className={styles.heroActions}>
          <Link className={styles.cta} to={appHref}>{appLabel}</Link>
          <span className={styles.heroNote}>No setup. Your thoughts stay yours.</span>
        </div>
        <LandingDemo appHref={appHref} signedIn={signedIn} />
      </section>

      <h2 className={styles.heading}>Built to stay out of the way</h2>
      <p className={styles.sub}>Capture first. Organise later — or never.</p>
      <div className={styles.features}>
        {FEATURES.map((feature) => (
          <div className={styles.feature} key={feature.title}>
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
          </div>
        ))}
      </div>

      <h2 className={styles.heading}>How it works</h2>
      <ol className={styles.steps}>
        {STEPS.map((step) => (
          <li key={step.title}><strong>{step.title}</strong> — {step.body}</li>
        ))}
      </ol>

      <div className={styles.note}>Draft landing page — not published, and no download link yet.</div>

      <footer className={styles.footer}>
        <span>Blurt — a quiet place for loud thoughts.</span>
        <nav className={styles.footerLinks} aria-label="Legal">
          <Link to={ROUTES.privacy}>Privacy</Link>
          <Link to={ROUTES.terms}>Terms</Link>
          <Link to={appHref}>{appLabel}</Link>
        </nav>
      </footer>
    </div>
  );
}
