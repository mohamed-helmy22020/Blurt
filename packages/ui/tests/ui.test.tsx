import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { CaptureBox, EmptyState, SettingsScreen, Stream } from "../src/index.js";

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
});
