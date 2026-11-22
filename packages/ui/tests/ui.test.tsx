import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { CaptureBox, EmptyState, Stream } from "../src/index.js";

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
