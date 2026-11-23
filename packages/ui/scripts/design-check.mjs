#!/usr/bin/env node
/**
 * Lightweight design QA checks for the "Paper and ink" UI (issue #14).
 * Static source checks: self-hosted fonts, design tokens, focus visibility,
 * reduced motion, and accessible error color. Plain node script — no test runner.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function existsSafe(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, files);
    else if (/\.(css|tsx?|jsx?)$/.test(entry)) files.push(full);
  }
  return files;
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const roots = ["packages/ui/src", "apps/desktop/src"].map((r) => join(repoRoot, r));
const sources = [];
for (const r of roots) {
  if (existsSafe(r)) sources.push(...walk(r));
}

const failures = [];
let sawTokens = false;
let sawFocusVisible = false;
let sawReducedMotion = false;
let sawSelfHostedFonts = true;

for (const file of sources) {
  const src = readFileSync(file, "utf8");
  if (/\.css$/.test(file)) {
    if (/@font-face[\s\S]*?url\(["']https?:/i.test(src)) sawSelfHostedFonts = false;
    if (/--blurt-paper|--blurt-ink\b/.test(src)) sawTokens = true;
    if (/:focus-visible/.test(src)) sawFocusVisible = true;
    if (/prefers-reduced-motion/.test(src)) sawReducedMotion = true;
    if (/color:\s*red\b/i.test(src)) failures.push(`${file}: error state uses bare red`);
  }
  if (/\.(tsx?|jsx?)$/.test(file) && /color:\s*"red"|color:\s*"red"/.test(src)) {
    failures.push(`${file}: error state uses bare red`);
  }
}

if (!sawSelfHostedFonts) failures.push("external font loading detected");
if (!sawTokens) failures.push("design tokens (--blurt-*) missing from UI sources");
if (!sawFocusVisible) failures.push("no :focus-visible rule found");
if (!sawReducedMotion) failures.push("no prefers-reduced-motion handling found");

if (failures.length) {
  console.error("design check failed:\n" + failures.join("\n"));
  process.exit(1);
}

console.log("design check ok");
