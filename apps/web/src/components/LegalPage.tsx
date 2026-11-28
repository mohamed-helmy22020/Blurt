import React from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "../routes.js";
import styles from "./LegalPage.module.css";

export type LegalPageProps = { kind: "privacy" | "terms" };

type Content = {
  title: string;
  intro: string;
  sections: Array<{ heading: string; body: string }>;
};

const CONTENT: Record<LegalPageProps["kind"], Content> = {
  privacy: {
    title: "Privacy Policy",
    intro: "This policy explains what Blurt does with your data. It is written in plain language.",
    sections: [
      {
        heading: "What the app does",
        body: "You type thoughts and save them to your device. When synced, thoughts go to the Blurt server and are stored there.",
      },
      {
        heading: "What the server stores",
        body: "When you create an account, the server stores your email address, a password hash (Argon2id), sessions and refresh tokens, thoughts you save and sync, the sync change log, and password reset records.",
      },
      {
        heading: "Storage and encryption",
        body: "In v1, thoughts synced to the server are stored server-side in plain, readable form; they are not end-to-end encrypted at the server. The native client encrypts the local copy on your device with SQLCipher and keeps the key in your device keychain; the web client relies on server-synced data.",
      },
      {
        heading: "Retention and deletion",
        body: "Data is kept only as long as needed: thoughts until you delete your account, sessions until they expire or are revoked, reset records until used or expired. Deleting your account requires your current password and removes the associated data on the server and local device.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    intro: "These terms cover your use of Blurt and your account.",
    sections: [
      {
        heading: "Acceptable use",
        body: "You agree to use Blurt lawfully and respectfully. You may not use it to store or share other people's private information without their permission, or to break the law. You are responsible for the thoughts you save.",
      },
      {
        heading: "Account responsibilities",
        body: "You are responsible for keeping your password safe and for activity under your account. One account per person is expected; account deletion requires your current password and removes the associated data on the server and local device.",
      },
      {
        heading: "Termination",
        body: "You can delete your account at any time from Settings; deletion requires your current password and cascades server-side deletion of thoughts, sessions, reset records, sync changes, and the account record, and wipes the local encrypted store on the device.",
      },
    ],
  },
};

export function LegalPage({ kind }: LegalPageProps) {
  const content = CONTENT[kind];

  return (
    <main className={styles.page}>
      <Link className={styles.brand} to={ROUTES.landing} aria-label="Blurt home">
        <img src="/logo.svg" width={36} height={36} alt="" />
        <span>Blurt</span>
      </Link>
      <hr className={styles.rule} />
      <h1 className={styles.title}>{content.title}</h1>
      <p className={styles.body}>{content.intro}</p>
      {content.sections.map((section) => (
        <section key={section.heading}>
          <h2 className={styles.heading}>{section.heading}</h2>
          <p className={styles.body}>{section.body}</p>
        </section>
      ))}
      <footer className={styles.back}>
        <Link to={ROUTES.landing}>← Back to Blurt</Link>
      </footer>
    </main>
  );
}
