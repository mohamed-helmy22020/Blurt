import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { CaptureBox, EmptyState, PasswordResetConfirmScreen, PasswordResetRequestScreen, SettingsScreen, Stream, UndoToasts } from "../src/index.js";

describe("ui smoke", () => {
  it("CaptureBox renders textarea and Save button", () => {
    const html = renderToStaticMarkup(React.createElement(CaptureBox, { onSave: () => {} }));
    expect(html).toContain("Blurt a thought");
    expect(html).toContain("Save");
  });

  it("EmptyState renders its message", () => {
    const html = renderToStaticMarkup(React.createElement(EmptyState));
    expect(html).toContain("Nothing yet. Type a thought above.");
  });

  it("SettingsScreen renders account, shortcut, version, autostart, and sessions", () => {
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        accountEmail: "a@b.com",
        sessions: [
          {
            id: "s1",
            userAgent: "Blurt Desktop",
            createdAt: new Date().toISOString(),
            expiresAt: new Date().toISOString(),
            lastUsedAt: new Date().toISOString(),
          },
        ],
        autostart: true,
        onAutostartChange: () => {},
        shortcut: "Super+Shift+Space",
        version: "0.1.0",
        onRevoke: () => {},
        onBack: () => {},
      }),
    );
    expect(html).toContain("a@b.com");
    expect(html).toContain("Super+Shift+Space");
    expect(html).toContain("0.1.0");
    expect(html).toContain("Autostart");
    expect(html).toContain("Blurt Desktop");
    expect(html).toContain("Revoke");
  });

  it("marks the current session and hides its revoke action", () => {
    const iso = new Date().toISOString();
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        sessions: [
          { id: "current", userAgent: "This device", createdAt: iso, expiresAt: iso, lastUsedAt: iso, current: true },
          { id: "other", userAgent: "Other device", createdAt: iso, expiresAt: iso, lastUsedAt: iso },
        ],
        version: "0.1.0",
        onRevoke: () => {},
        onBack: () => {},
      }),
    );
    expect(html).toContain("Current");
    expect(html.match(/Revoke/g)).toHaveLength(1);
  });

  it("SettingsScreen renders delete account section with password and confirm action", () => {
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        accountEmail: "a@b.com",
        sessions: [],
        autostart: false,
        onAutostartChange: () => {},
        shortcut: "Super+Shift+Space",
        version: "0.1.0",
        onRevoke: () => {},
        onBack: () => {},
        onDeleteAccount: () => {},
      }),
    );
    expect(html).toContain("Delete account");
    expect(html).toContain("This permanently deletes your account");
    expect(html).toContain('type="password"');
    expect(html).toContain("Confirm with your password");
  });

  it("SettingsScreen renders privacy and terms links when provided", () => {
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        accountEmail: "a@b.com",
        sessions: [],
        autostart: false,
        onAutostartChange: () => {},
        shortcut: "Super+Shift+Space",
        version: "0.1.0",
        onRevoke: () => {},
        onBack: () => {},
        onDeleteAccount: () => {},
        privacyHref: "https://example.com/privacy",
        termsHref: "https://example.com/terms",
      }),
    );
    expect(html).toContain("Privacy policy");
    expect(html).toContain("https://example.com/privacy");
    expect(html).toContain("Terms");
    expect(html).toContain("https://example.com/terms");
  });

  it("SettingsScreen renders legal links as buttons when navigation is handled in-app", () => {
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        sessions: [],
        version: "web",
        onRevoke: () => {},
        onBack: () => {},
        onLegalNavigate: () => {},
      }),
    );
    expect(html).toContain("Privacy policy");
    expect(html).toContain("Terms");
    expect(html).toContain('type="button"');
    expect(html).not.toContain("href=");
  });

  it("SettingsScreen renders delete account error from failed re-auth", () => {
    const html = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        accountEmail: "a@b.com",
        sessions: [],
        autostart: false,
        onAutostartChange: () => {},
        shortcut: "Super+Shift+Space",
        version: "0.1.0",
        onRevoke: () => {},
        onBack: () => {},
        onDeleteAccount: () => {},
        deleteError: "Invalid email or password",
      }),
    );
    expect(html).toContain("Invalid email or password");
  });

  it("PasswordResetRequestScreen renders email input and send code button", () => {
    const html = renderToStaticMarkup(
      React.createElement(PasswordResetRequestScreen, {
        email: "a@b.com",
        onEmailChange: () => {},
        onSubmit: () => {},
        onBack: () => {},
        error: "bad",
      }),
    );
    expect(html).toContain("a@b.com");
    expect(html).toContain("Send code");
    expect(html).toContain("bad");
  });

  it("PasswordResetConfirmScreen renders code, password, and reset button", () => {
    const html = renderToStaticMarkup(
      React.createElement(PasswordResetConfirmScreen, {
        code: "123456",
        onCodeChange: () => {},
        password: "secret",
        onPasswordChange: () => {},
        onSubmit: () => {},
        onBack: () => {},
      }),
    );
    expect(html).toContain("123456");
    expect(html).toContain("Reset password");
  });

  it("Stream renders supplied thought text with absolute time affordance", () => {
    const iso = new Date().toISOString();
    const html = renderToStaticMarkup(
      React.createElement(Stream, {
        thoughts: [{ id: "1", text: "hello thought", createdAt: iso }],
      }),
    );
    expect(html).toContain("hello thought");
    expect(html).toContain("aria-label");
  });

  it("Stream shows copy feedback only for the copied thought", () => {
    const iso = new Date().toISOString();
    const thoughts = [
      { id: "1", text: "first", createdAt: iso },
      { id: "2", text: "second", createdAt: iso },
    ];
    const html = renderToStaticMarkup(
      React.createElement(Stream, { thoughts, copiedId: "2" }),
    );
    expect(html.match(/Copied to clipboard/g)).toHaveLength(1);
    expect(html).toContain('role="status"');
  });

  it("UndoToasts shows each deleted thought with an undo action", () => {
    const iso = new Date().toISOString();
    const html = renderToStaticMarkup(
      React.createElement(UndoToasts, {
        thoughts: [
          { id: "1", text: "first deleted thought", createdAt: iso },
          { id: "2", text: "second deleted thought", createdAt: iso },
        ],
        onUndo: () => {},
      }),
    );
    expect(html).toContain("first deleted thought");
    expect(html).toContain("second deleted thought");
    expect(html.match(/>Undo</g)).toHaveLength(2);
    expect(html).toContain("Thought deleted");
  });
});
