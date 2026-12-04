#!/usr/bin/env node
/* Claudian Studio server
   usage: node server.js <siteDir> [port] [--open]
   - /            the studio (site + live agent cursors)
   - /site/...    the site being built (plain static files)
   - /events      server-sent events: agent activity + file changes
   Agents report what they are doing with:  node say.js <agent> <target> <start|done> [note]
   which appends one JSON line to <siteDir>/.studio/events.jsonl */
const http = require("http"), fs = require("fs"), path = require("path");

const SITE = path.resolve(process.argv[2] || "site");
const PORT = +(process.argv.slice(3).find(a => /^\d+$/.test(a)) || 4321);
const HERE = __dirname;
const LOG = path.join(SITE, ".studio", "events.jsonl");
fs.mkdirSync(path.dirname(LOG), { recursive: true });
const openUrl = url => { if (!process.argv.includes("--open") || process.env.STUDIO_NO_OPEN) return; const cmd = process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`; require("child_process").exec(cmd); };

/* one studio per site folder: if one is already running, reuse it */
const LOCK = path.join(SITE, ".studio", "server.json");
try {
  const { port: p } = JSON.parse(fs.readFileSync(LOCK, "utf8"));
  const r = require("child_process").spawnSync(process.execPath, ["-e", `fetch("http://localhost:${p}/whoami").then(r=>r.text()).then(t=>{process.stdout.write(t)}).catch(()=>{})`], { encoding: "utf8", timeout: 4000 });
  if (r.stdout === SITE) { console.log(`STUDIO http://localhost:${p}   (already running)`); openUrl(`http://localhost:${p}`); process.exit(0); }
} catch {}
if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, "");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".glb": "model/gltf-binary" };

const clients = new Set();
const send = msg => { const line = `data: ${JSON.stringify(msg)}\n\n`; for (const c of clients) c.write(line); };

/* follow the events log */
let logSize = fs.statSync(LOG).size;
fs.watchFile(LOG, { interval: 120 }, () => {
  const size = fs.statSync(LOG).size;
  if (size < logSize) logSize = 0;
  if (size === logSize) return;
  const fd = fs.openSync(LOG, "r"), buf = Buffer.alloc(size - logSize);
  fs.readSync(fd, buf, 0, buf.length, logSize); fs.closeSync(fd); logSize = size;
  for (const line of buf.toString("utf8").split("\n")) { if (!line.trim()) continue; try { send({ kind: "agent", ...JSON.parse(line) }); } catch {} }
});

/* watch site files */
const pending = new Map();
try {
  fs.watch(SITE, { recursive: true }, (_, file) => {
    if (!file || file.startsWith(".studio") || file.includes("node_modules") || file.startsWith(".vercel")) return;
    const f = file.split(path.sep).join("/");
    clearTimeout(pending.get(f));
    pending.set(f, setTimeout(() => { pending.delete(f); send({ kind: "file", path: f, t: Date.now() }); }, 90));
  });
} catch (e) { console.warn("file watching unavailable:", e.message); }

function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write("retry: 1000\n\n"); clients.add(res);
    const ping = setInterval(() => res.write(": ping\n\n"), 15000);
    req.on("close", () => { clearInterval(ping); clients.delete(res); });
    return;
  }
  if (url === "/whoami") { res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }); return res.end(SITE); }
  if (url === "/" || url === "/studio") return serveFile(res, path.join(HERE, "studio.html"));
  if (url.startsWith("/studio/")) {
    const f = path.join(HERE, url.slice(8));
    if (!f.startsWith(HERE)) { res.writeHead(403); return res.end(); }
    return serveFile(res, f);
  }
  if (url === "/site") { res.writeHead(302, { location: "/site/" }); return res.end(); }
  if (url.startsWith("/site/")) {
    let f = path.join(SITE, url.slice(6));
    if (!f.startsWith(SITE)) { res.writeHead(403); return res.end(); }
    if (url.endsWith("/")) f = path.join(f, "index.html");
    // a page listed in site.json "pages" has no file of its own while building: serve the template
    const pg = url.match(/^\/site\/([^/]+)\.html$/);
    if (pg && !fs.existsSync(f)) { try { if ((JSON.parse(fs.readFileSync(path.join(SITE, "site.json"), "utf8")).pages || {})[pg[1]]) f = path.join(SITE, "index.html"); } catch {} }
    return serveFile(res, f);
  }
  res.writeHead(404); res.end();
});
let port = PORT;
server.on("error", e => { if (e.code === "EADDRINUSE" && port < PORT + 20) server.listen(++port); else throw e; });
server.on("listening", () => {
  const url = `http://localhost:${port}`;
  console.log(`STUDIO ${url}   (site: ${SITE})`);
  fs.writeFileSync(LOCK, JSON.stringify({ port, pid: process.pid }));
  openUrl(url);
});
server.listen(port);
