import React from "react";
import controlStyles from "./SettingsScreen.controls.module.css";

export type SettingsLegalPage = "privacy" | "terms";

export type SettingsLegalLinksProps = {
  onNavigate?: ((page: SettingsLegalPage) => void) | undefined;
  privacyHref?: string | undefined;
  termsHref?: string | undefined;
};

type LinkProps = {
  label: string;
  page: SettingsLegalPage;
  href?: string | undefined;
  onNavigate?: ((page: SettingsLegalPage) => void) | undefined;
};

function LegalLink({ label, page, href, onNavigate }: LinkProps) {
  if (onNavigate) {
    return (
      <button
        type="button"
        className={`${controlStyles.link} ${controlStyles.linkButton}`}
        onClick={() => onNavigate(page)}
      >
        {label}
      </button>
    );
  }
  return <a className={controlStyles.link} href={href}>{label}</a>;
}

export function SettingsLegalLinks({ onNavigate, privacyHref, termsHref }: SettingsLegalLinksProps) {
  const showPrivacy = Boolean(onNavigate || privacyHref);
  const showTerms = Boolean(onNavigate || termsHref);
  if (!showPrivacy && !showTerms) return null;

  return (
    <nav className={controlStyles.links} aria-label="Legal">
      {showPrivacy ? <LegalLink label="Privacy policy" page="privacy" href={privacyHref} onNavigate={onNavigate} /> : null}
      {showPrivacy && showTerms ? <span className={controlStyles.sep} aria-hidden="true"> · </span> : null}
      {showTerms ? <LegalLink label="Terms" page="terms" href={termsHref} onNavigate={onNavigate} /> : null}
    </nav>
  );
}
