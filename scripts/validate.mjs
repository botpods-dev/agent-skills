#!/usr/bin/env node
// Local validation for this repository. No dependencies.
//   node scripts/validate.mjs
// Checks: SKILL.md frontmatter, marketplace/plugin JSON, the plugin folder's contents,
// relative markdown links, and a check for anything that looks like a real API token.
import { readFileSync, readdirSync, statSync, existsSync, lstatSync, readlinkSync } from "node:fs";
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
// The Claude Code plugin lives in its own folder; everything else (CI, this script) stays outside it.
const PLUGIN_DIR = "plugin";
const pluginRoot = join(root, PLUGIN_DIR);
const skillsDir = join(pluginRoot, "skills");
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
const plPath = join(pluginRoot, ".claude-plugin", "plugin.json");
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
// The plugin folder must hold the skills and the MCP config as real files, because a plugin
// installed from a directory listing does not follow links out of its folder.
if (mp && !(mp.plugins ?? []).some((p) => p.name === pl?.name && p.source === `./${PLUGIN_DIR}`))
  fail(`${rel(mpPath)}: the "${pl?.name}" plugin must use source "./${PLUGIN_DIR}"`);
for (const f of [".claude-plugin/plugin.json", ".claude-plugin/icon.png", ".mcp.json", "README.md", "LICENSE", "skills/botpods-platform/SKILL.md"])
  if (!existsSync(join(pluginRoot, f))) fail(`${PLUGIN_DIR}/${f} is missing`);
for (const k of ["version", "license", "homepage", "privacyPolicyUrl", "icon"])
  if (pl && !pl[k]) fail(`${rel(plPath)}: missing "${k}"`);

// The plugin directory accepts only Markdown, text, JSON, YAML and images, so the plugin folder
// holds nothing else: no scripts, no tool configs, no links.
const ALLOWED_TOP = new Set([".claude-plugin", ".mcp.json", "README.md", "LICENSE", "skills"]);
const ALLOWED_EXT = /\.(md|txt|json|ya?ml|png|jpe?g|gif|svg|webp)$/i;
for (const name of readdirSync(pluginRoot))
  if (!ALLOWED_TOP.has(name)) fail(`${PLUGIN_DIR}/${name}: not allowed in the plugin folder`);
for (const name of readdirSync(join(pluginRoot, ".claude-plugin")))
  if (name !== "plugin.json" && name !== "icon.png") fail(`${PLUGIN_DIR}/.claude-plugin/${name}: not allowed in the plugin folder`);
(function checkPluginFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const l = lstatSync(p);
    if (l.isSymbolicLink()) fail(`${rel(p)}: links are not allowed in the plugin folder`);
    else if (l.isDirectory()) checkPluginFiles(p);
    else if (p !== join(pluginRoot, "LICENSE") && !ALLOWED_EXT.test(name)) fail(`${rel(p)}: file type not allowed in the plugin folder`);
  }
})(pluginRoot);

// The Gemini CLI extension is the repository root: it loads skills/ from there, so skills/ is a
// relative link to the plugin's skills, and its version follows the plugin's.
const gxPath = join(root, "gemini-extension.json");
const gx = readJson(gxPath);
let skillsLink = null;
try {
  skillsLink = lstatSync(join(root, "skills")).isSymbolicLink() ? readlinkSync(join(root, "skills")) : null;
} catch {}
if (skillsLink !== `${PLUGIN_DIR}/skills`) fail(`skills must be a link to ${PLUGIN_DIR}/skills (for the Gemini CLI extension)`);
if (gx && pl && gx.version !== pl.version) fail(`${rel(gxPath)}: version ${gx.version} differs from plugin.json ${pl.version}`);
if (gx?.contextFileName && !existsSync(join(root, gx.contextFileName))) fail(`${rel(gxPath)}: ${gx.contextFileName} is missing`);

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

// The plugin directory's text check rejects words in every file of the plugin folder
// (install steps, shell and package-manager commands, variables, settings, credentials and
// hook names, agent files, CLI options, slash commands, character codes, templates).
// Web addresses are stripped first: they do not block a new plugin.
const DIRECTORY_WORDS = [
  [/\b(install(s|ed|ing|ation)?|download(s|ed|ing)?)\b/i, "install or download step"],
  [/\b(npm|npx|pnpm|yarn|pip3?|pipx|uvx?|brew|apt(-get)?|docker|curl|wget|openssl|printf|bash -c)\b/i, "shell or package-manager command"],
  [/(\b|_)(settings?|credentials?|hooks?)(\b|_)/i, "settings, credentials or hooks word"],
  [/\b(CLAUDE|AGENTS|GEMINI)\.md\b|\.mcp\.json|settings\.json|config\.toml|(^|[\s`'"])\.env\b/, "agent or settings file name"],
  [/(^|[\s`(])--[a-z][a-z-]+/, "command-line option"],
  [/(^|[\s`(\[])\/(mcp|plugin|hooks|agents|config|install|login)\b/, "slash command"],
  [/\$\{|\$[A-Z_]{2,}/, "variable"],
  [/&#x?[0-9a-f]+;/i, "character code"],
  [/\{\{/, "template"],
  [/\b(reconnect(s|ed|ing)?|re-add|re-run|in their client|server list|CI)\b/, "client setup step in plain words"],
  [/\b(authorization|bearer|env)\b|bp_tok_/i, "credential header or environment block"],
  [/\bwindow\.\w/, "browser address code"],
];
for (const f of files.filter((p) => p.startsWith(pluginRoot + "/") && p !== join(pluginRoot, "LICENSE"))) {
  const lines = readFileSync(f, "utf8").replace(/https?:\/\/[^\s)>"'`]+/g, "URL").split("\n");
  lines.forEach((line, i) => {
    for (const [re, label] of DIRECTORY_WORDS) if (re.test(line)) fail(`${rel(f)}:${i + 1}: plugin directory text check: ${label}`);
  });
}

// Regressions the directory review rejects: nothing in the plugin's Markdown may read as a
// wire format, a header, a signature recipe, a command or a template.
const FORMAT_RULES = [
  [/\{"|\["|\[\{/, "JSON literal (describe arguments in words)"],
  [/\bX-[A-Za-z]+(-[A-Za-z0-9]+)+\b/, "HTTP header format"],
  [/sha256=/i, "signature format"],
  [/whsec_/, "signing secret format"],
  [/\bPOST\b/, "HTTP method word"],
  [/\bbash\b/i, "shell word"],
  [/<[a-z][a-z _.-]*>/, "angle-bracket placeholder"],
];
const CRON_LIKE = /(^|[\s`"'(])([\d*/,-]+\s+){4}[\d*/,-]+(?=$|[\s`"').,;:])/;
const pluginMd = files.filter((p) => p.startsWith(pluginRoot + "/") && p.endsWith(".md"));
for (const f of pluginMd) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    for (const [re, label] of FORMAT_RULES) if (re.test(line)) fail(`${rel(f)}:${i + 1}: ${label}`);
    const c = line.match(CRON_LIKE);
    if (c && c[0].includes("*")) fail(`${rel(f)}:${i + 1}: cron-like string`);
  });
}
const readmeText = readFileSync(join(pluginRoot, "README.md"), "utf8");
const readmeAddresses = readmeText.match(/https?:\/\/[^\s)>"'`]+/g) ?? [];
if (readmeAddresses.length > 3) fail(`${PLUGIN_DIR}/README.md: ${readmeAddresses.length} web addresses (at most 3)`);

// Skills carry no web addresses and nothing that reads as a command: once the plugin is live,
// addresses outside the plugin README block updates. Links belong in plugin/README.md.
for (const f of files.filter((p) => p.startsWith(skillsDir + "/"))) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(app|com|io|dev|org|net)\b/i.test(line)) fail(`${rel(f)}:${i + 1}: web address in a skill (put links in plugin/README.md)`);
    if (/```/.test(line)) fail(`${rel(f)}:${i + 1}: code block in a skill (describe tool calls in prose)`);
    if (/\b(GET|POST|PUT|PATCH|DELETE) \/|\/v1\b/.test(line)) fail(`${rel(f)}:${i + 1}: REST request in a skill (name the MCP tool)`);
  });
}

if (errors.length) {
  console.error(errors.map((e) => `error: ${e}`).join("\n"));
  console.error(`\n${errors.length} problem(s) found`);
  process.exit(1);
}
console.log(`ok: ${skillNames.length} skills, ${mdFiles.length} markdown files, manifests valid`);
