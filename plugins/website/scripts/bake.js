#!/usr/bin/env node
/* Bundle the finished site for deployment (no studio, no cursors — visitors just see the site).
   usage: node bake.js <siteDir> [outDir=<siteDir>/.deploy] */
const fs = require("fs"), path = require("path");
const SITE = path.resolve(process.argv[2] || "site");
const OUT = path.resolve(process.argv[3] || path.join(SITE, ".deploy"));
const SKIP = new Set([".studio", ".deploy", ".vercel", "node_modules", ".git", ".gitignore"]);
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

if (!fs.existsSync(path.join(SITE, "site.json"))) { console.error("site.json not found in " + SITE); process.exit(1); }
// empty the folder but keep it (and its Vercel link)
if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (f !== ".vercel") fs.rmSync(path.join(OUT, f), { recursive: true, force: true });

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}
copyDir(SITE, OUT);

// sections are baked into index.html so the page shows up at once
const cfg = JSON.parse(fs.readFileSync(path.join(SITE, "site.json"), "utf8"));
const tpl = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
function bake(sections, title, file) {
const slots = (sections || []).map(id => {
  const f = path.join(SITE, "sections", id + ".html");
  const html = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  const tag = id === "nav" ? "header" : id === "footer" ? "footer" : "section";
  return `<${tag} data-sec="${esc(id)}" class="slot">\n${html}\n</${tag}>`;
}).join("\n");
let index = tpl;
index = index.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title || "")}</title>`)
  .replace(/<html lang="[^"]*"/, `<html lang="${esc(cfg.lang || "ko")}"`)
  .replace(/<div id="app"><\/div>/, `<div id="app" data-baked>\n${slots}\n</div>`);
if (cfg.description) index = index.replace("</title>", `</title>\n<meta name="description" content="${esc(cfg.description)}">`);
fs.writeFileSync(path.join(OUT, file), index);
}
bake(cfg.sections, cfg.title, "index.html");
const pages = Object.entries(cfg.pages || {});
for (const [id, pg] of pages) bake(pg.sections, pg.title ? `${pg.title} — ${cfg.title || ""}` : cfg.title, id + ".html");

console.log(`baked → ${OUT}  (${(cfg.sections || []).length} sections${pages.length ? `, ${pages.length + 1} pages` : ""})`);
