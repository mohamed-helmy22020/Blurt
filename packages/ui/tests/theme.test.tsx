import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "../src/ThemeToggle.js";
import { getThemePreference, setThemePreference } from "../src/theme-controller.js";

function mockStorage(value: string | null) {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", { getItem: () => value, setItem });
  return setItem;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme preference", () => {
  it("follows the system when nothing is stored", () => {
    mockStorage(null);
    expect(getThemePreference()).toBe("system");
  });

  it("reads a stored choice and ignores unknown values", () => {
    mockStorage("dark");
    expect(getThemePreference()).toBe("dark");
    mockStorage("neon");
    expect(getThemePreference()).toBe("system");
  });

  it("persists a new choice", () => {
    const setItem = mockStorage(null);
    setThemePreference("light");
    expect(setItem).toHaveBeenCalledWith("blurt.theme", "light");
  });
});

describe("ThemeToggle", () => {
  it("offers all three choices with one pressed", () => {
    mockStorage(null);
    const html = renderToStaticMarkup(React.createElement(ThemeToggle));
    expect(html).toContain('aria-label="Appearance"');
    expect(html).toContain("System");
    expect(html).toContain("Light");
    expect(html).toContain("Dark");
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});
