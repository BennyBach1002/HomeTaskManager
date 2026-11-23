import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import vi from "../locales/vi/translation.json";
import zhCN from "../locales/zh-CN/translation.json";

// "home.title" for nested objects, and the key itself for the flat natural-language ones.
const keysOf = (object, prefix = "") =>
  Object.entries(object).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keysOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

const viKeys = new Set(keysOf(vi));
const zhKeys = new Set(keysOf(zhCN));

// src/, the parent of this __tests__ folder.
const srcRoot = join(import.meta.dirname, "..");

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return ["__tests__", "locales"].includes(entry.name) ? [] : sourceFiles(path);
    }
    return /\.(jsx?|mjs)$/.test(entry.name) ? [path] : [];
  });
}

// Every t("literal key") call in the app. Keys built at run time are not listed.
const T_CALL = /\bt\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g;
const usedKeys = new Map();
for (const file of sourceFiles(srcRoot)) {
  for (const match of readFileSync(file, "utf8").matchAll(T_CALL)) {
    const key = match[1] ?? match[2];
    if (!usedKeys.has(key)) usedKeys.set(key, relative(srcRoot, file));
  }
}

describe("locales", () => {
  it("vi and zh-CN have the same keys", () => {
    expect([...viKeys].filter((key) => !zhKeys.has(key))).toEqual([]);
    expect([...zhKeys].filter((key) => !viKeys.has(key))).toEqual([]);
  });

  it("every text the app translates exists in vi", () => {
    const missing = [...usedKeys]
      .filter(([key]) => !viKeys.has(key))
      .map(([key, file]) => `${key} (${file})`);
    expect(missing).toEqual([]);
  });

  it("every text the app translates exists in zh-CN", () => {
    const missing = [...usedKeys]
      .filter(([key]) => !zhKeys.has(key))
      .map(([key, file]) => `${key} (${file})`);
    expect(missing).toEqual([]);
  });
});
