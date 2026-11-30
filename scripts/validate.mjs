#!/usr/bin/env node
// Checks a plugin index file the way Agent Commander reads it, with Node
// built-ins only:
//
// - at most 1 MiB of JSON;
// - valid against schema/plugin-index.schema.json;
// - no plugin ID or repository listed twice (repositories compare without case);
// - each repository is owner/repo, with no tag and no ".git" ending.
//
// Usage: node scripts/validate.mjs [index.json]
// Exits 0 when the index is valid, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_INDEX_BYTES = 1 << 20;
const schemaPath = join(dirname(fileURLToPath(import.meta.url)), "..", "schema", "plugin-index.schema.json");
const indexPath = process.argv[2] ?? "index.json";

// The subset of JSON Schema the index schema uses. Any other keyword is an
// error, so a schema change cannot be skipped by accident.
const ANNOTATIONS = new Set(["$schema", "$id", "title", "description", "$defs"]);
const KEYWORDS = new Set([
  "type", "required", "additionalProperties", "properties", "const", "maxItems",
  "items", "$ref", "maxLength", "pattern", "uniqueItems",
]);

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function check(schema, value, root, at, problems) {
  for (const key of Object.keys(schema)) {
    if (!ANNOTATIONS.has(key) && !KEYWORDS.has(key)) throw new Error(`the schema uses ${key} at ${at}, which this script does not check`);
  }
  if (schema.$ref) {
    const match = /^#\/\$defs\/([A-Za-z0-9_]+)$/.exec(schema.$ref);
    if (!match || !root.$defs?.[match[1]]) throw new Error(`the schema has an unknown $ref ${schema.$ref}`);
    check(root.$defs[match[1]], value, root, at, problems);
  }
  const type = typeOf(value);
  if (schema.type) {
    const ok = schema.type === type || (schema.type === "number" && type === "integer");
    if (!ok) {
      problems.push(`${at}: must be ${schema.type}, not ${type}`);
      return;
    }
  }
  if ("const" in schema && JSON.stringify(value) !== JSON.stringify(schema.const)) {
    problems.push(`${at}: must be ${JSON.stringify(schema.const)}`);
  }
  if (type === "string") {
    if (schema.maxLength !== undefined && [...value].length > schema.maxLength) problems.push(`${at}: longer than ${schema.maxLength} characters`);
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, "u").test(value)) problems.push(`${at}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (type === "array") {
    if (schema.maxItems !== undefined && value.length > schema.maxItems) problems.push(`${at}: more than ${schema.maxItems} items`);
    if (schema.uniqueItems) {
      const seen = new Set(value.map((v) => JSON.stringify(v)));
      if (seen.size !== value.length) problems.push(`${at}: items must be unique`);
    }
    if (schema.items) value.forEach((item, i) => check(schema.items, item, root, `${at}[${i}]`, problems));
  }
  if (type === "object") {
    for (const key of schema.required ?? []) {
      if (!(key in value)) problems.push(`${at}: ${key} is required`);
    }
    const properties = schema.properties ?? {};
    for (const [key, item] of Object.entries(value)) {
      if (properties[key]) check(properties[key], item, root, `${at}.${key}`, problems);
      else if (schema.additionalProperties === false) problems.push(`${at}: unknown field ${key}`);
    }
  }
}

function validate(raw, schema) {
  if (raw.length > MAX_INDEX_BYTES) return [`the index is larger than ${MAX_INDEX_BYTES} bytes`];
  let index;
  try {
    index = JSON.parse(raw.toString("utf8"));
  } catch (error) {
    return [`the index is not JSON: ${error.message}`];
  }
  const problems = [];
  check(schema, index, schema, "index", problems);
  if (problems.length > 0 || !Array.isArray(index.plugins)) return problems;

  // What a schema cannot say.
  const ids = new Set();
  const repositories = new Set();
  index.plugins.forEach((entry, i) => {
    const at = `index.plugins[${i}]`;
    if (entry.repository.includes("@") || entry.repository.endsWith(".git")) {
      problems.push(`${at}: repository ${JSON.stringify(entry.repository)} is not owner/repo`);
    }
    if (ids.has(entry.id)) problems.push(`${at}: plugin ID ${entry.id} is listed twice`);
    const repository = entry.repository.toLowerCase();
    if (repositories.has(repository)) problems.push(`${at}: repository ${entry.repository} is listed twice`);
    ids.add(entry.id);
    repositories.add(repository);
  });
  return problems;
}

const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
const problems = validate(readFileSync(indexPath), schema);
if (problems.length > 0) {
  console.error(`${indexPath} is not a valid plugin index:`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`${indexPath} is a valid plugin index.`);
