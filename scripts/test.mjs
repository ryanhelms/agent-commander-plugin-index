#!/usr/bin/env node
// Runs scripts/validate.mjs over the fixtures: every file in test/valid must
// pass and every file in test/invalid must fail.
// Usage: node scripts/test.mjs

import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const validator = join(root, "scripts", "validate.mjs");
let failures = 0;

for (const [folder, shouldPass] of [["valid", true], ["invalid", false]]) {
  for (const name of readdirSync(join(root, "test", folder)).filter((n) => n.endsWith(".json")).sort()) {
    let passed = true;
    try {
      execFileSync(process.execPath, [validator, join(root, "test", folder, name)], { stdio: "ignore" });
    } catch {
      passed = false;
    }
    const ok = passed === shouldPass;
    if (!ok) failures++;
    console.log(`${ok ? "ok  " : "FAIL"} ${folder}/${name} ${shouldPass ? "passes" : "is refused"}`);
  }
}
if (failures > 0) {
  console.error(`${failures} fixture(s) gave the wrong result`);
  process.exit(1);
}
