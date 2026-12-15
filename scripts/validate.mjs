#!/usr/bin/env node
// Local validation for this repository. No dependencies.
//   node scripts/validate.mjs
// Checks: SKILL.md frontmatter, marketplace/plugin JSON, relative markdown links,
// and a check for anything that looks like a real API token.
import { readFileSync, readdirSync, statSync, existsSync, lstatSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (msg) => errors.push(msg);
const rel = (p) => relative(root, p);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const p = join(dir, name);
    const l = lstatSync(p);
    if (l.isSymbolicLink()) continue; // do not follow links
    if (l.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// --- SKILL.md frontmatter ---
const skillsDir = join(root, "skills");
const skillNames = readdirSync(skillsDir).filter((n) => statSync(join(skillsDir, n)).isDirectory());
if (skillNames.length === 0) fail("skills/: no skills found");
for (const dir of skillNames) {
  const file = join(skillsDir, dir, "SKILL.md");
  if (!existsSync(file)) {
    fail(`${rel(file)}: missing`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) {
    fail(`${rel(file)}: missing YAML frontmatter`);
    continue;
  }
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  if (!fm.name) fail(`${rel(file)}: frontmatter needs "name"`);
  else {
    if (fm.name !== dir) fail(`${rel(file)}: name "${fm.name}" must match directory "${dir}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name) || fm.name.length > 64)
      fail(`${rel(file)}: name must be lowercase letters, digits and hyphens, max 64 chars`);
  }
  if (!fm.description) fail(`${rel(file)}: frontmatter needs "description"`);
  else if (fm.description.length > 1024) fail(`${rel(file)}: description over 1024 characters`);
  if (text.split("\n").length > 500) fail(`${rel(file)}: over 500 lines, move detail into references/`);
}

// --- JSON manifests ---
function readJson(p) {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    fail(`${rel(p)}: invalid JSON (${e.message})`);
    return null;
  }
}
const mpPath = join(root, ".claude-plugin", "marketplace.json");
const plPath = join(root, ".claude-plugin", "plugin.json");
const mp = readJson(mpPath);
const pl = readJson(plPath);
if (mp) {
  for (const k of ["name", "owner", "plugins"]) if (!mp[k]) fail(`${rel(mpPath)}: missing "${k}"`);
  if (mp.name === "agent-skills") fail(`${rel(mpPath)}: "agent-skills" is a reserved marketplace name`);
  for (const p of mp.plugins ?? []) {
    if (!p.name || !p.source) fail(`${rel(mpPath)}: plugin entries need name and source`);
    else if (typeof p.source === "string") {
      if (!p.source.startsWith("./") || p.source.includes("..")) fail(`${rel(mpPath)}: bad relative source "${p.source}"`);
      else if (!existsSync(join(root, p.source))) fail(`${rel(mpPath)}: source "${p.source}" does not exist`);
    }
  }
}
if (pl) {
  if (!pl.name) fail(`${rel(plPath)}: missing "name"`);
  if (mp && !(mp.plugins ?? []).some((p) => p.name === pl.name))
    fail(`${rel(plPath)}: name "${pl.name}" has no matching marketplace entry`);
}
// The repository root is the plugin: it must hold the skills and the MCP config as real files,
// because a plugin installed from a directory listing does not follow links out of its folder.
if (mp && !(mp.plugins ?? []).some((p) => p.name === pl?.name && p.source === "./"))
  fail(`${rel(mpPath)}: the "${pl?.name}" plugin must use source "./" (the repository root)`);
for (const f of [".mcp.json", ".claude-plugin/icon.png", "skills/botpods-platform/SKILL.md"])
  if (!existsSync(join(root, f))) fail(`${f} is missing`);
for (const k of ["version", "license", "homepage", "privacyPolicyUrl", "icon"])
  if (pl && !pl[k]) fail(`${rel(plPath)}: missing "${k}"`);

// --- files: links and denylist ---
const files = walk(root).filter((f) => !/\.(png|jpg|gif)$/.test(f));
const mdFiles = files.filter((f) => f.endsWith(".md"));
// Generic checks only. Maintainers can add terms from a file outside the repo:
//   VALIDATE_EXTRA_DENYLIST=/path/to/terms.txt node scripts/validate.mjs   (one regex per line)
const denylist = [
  [/bp_tok_[A-Za-z0-9]{12,}\.[A-Za-z0-9_-]{8,}/, "something that looks like a real token"],
];
if (process.env.VALIDATE_EXTRA_DENYLIST) {
  for (const line of readFileSync(process.env.VALIDATE_EXTRA_DENYLIST, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (t && !t.startsWith("#")) denylist.push([new RegExp(t, "i"), "extra denylist term"]);
  }
}
for (const f of files) {
  if (f === join(root, "scripts", "validate.mjs")) continue;
  const text = readFileSync(f, "utf8");
  for (const [re, label] of denylist) if (re.test(text)) fail(`${rel(f)}: forbidden term: ${label}`);
}
for (const f of mdFiles) {
  const text = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].split("#")[0];
    if (!target || /^[a-z]+:/i.test(target)) continue;
    if (!existsSync(resolve(dirname(f), target))) fail(`${rel(f)}: broken relative link "${m[1]}"`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => `error: ${e}`).join("\n"));
  console.error(`\n${errors.length} problem(s) found`);
  process.exit(1);
}
console.log(`ok: ${skillNames.length} skills, ${mdFiles.length} markdown files, manifests valid`);
