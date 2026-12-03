#!/usr/bin/env node
/* Deploy a site to the user's own Vercel account.
   usage: node deploy.js <siteDir> <project-name>
   exit 2 = not logged in to Vercel (run `npx vercel login` first; the user approves it in the browser) */
const { spawnSync } = require("child_process"), path = require("path"), fs = require("fs");
const SITE = path.resolve(process.argv[2] || "site");
let name = (process.argv[3] || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
if (!name) { console.error("usage: node deploy.js <siteDir> <project-name>  (영문 소문자, 숫자, - 만)"); process.exit(1); }
const OUT = path.join(SITE, ".deploy");
const q = a => /^[\w@.:/=-]+$/.test(a) ? a : `"${a.replace(/"/g, '\\"')}"`;
const run = (args, opts = {}) => spawnSync(["npx", "--yes", "vercel@latest", ...args].map(q).join(" "), { encoding: "utf8", shell: true, ...opts });

const who = run(["whoami"]);
if (who.status !== 0) { console.error("NOT_LOGGED_IN: Vercel 로그인이 필요합니다. `npx vercel login` 후 다시 실행하세요."); process.exit(2); }
console.log("Vercel 계정: " + who.stdout.trim().split("\n").pop());

const bake = spawnSync(process.execPath, [path.join(__dirname, "bake.js"), SITE, OUT], { stdio: "inherit" });
if (bake.status !== 0) process.exit(bake.status || 1);

const dep = run(["deploy", OUT, "--prod", "--yes", "--project", name, "--create-if-missing"], { stdio: ["ignore", "pipe", "pipe"] });
const out = (dep.stdout || "") + "\n" + (dep.stderr || "");
process.stderr.write(dep.stderr || "");
if (dep.status !== 0) { console.error(dep.stdout || ""); process.exit(dep.status || 1); }
// the public address is the "Aliased" one; if the name was already taken by someone else, Vercel adds a suffix (e.g. name-rose.vercel.app)
const alias = (out.match(/Aliased\s+(https:\/\/\S+)/) || [])[1];
const prod = (out.match(/Production\s+(https:\/\/\S+)/) || [])[1];
const main = (alias || prod || (out.match(/https:\/\/\S+\.vercel\.app/g) || []).pop() || "").replace(/\/$/, "");
if (!main) { console.error("배포는 됐지만 주소를 찾지 못했습니다. Vercel 대시보드에서 확인하세요."); process.exit(1); }
fs.writeFileSync(path.join(SITE, ".studio", "deployed.json"), JSON.stringify({ project: name, url: main, t: Date.now() }, null, 2));
if (!main.startsWith(`https://${name}.vercel.app`)) console.log(`\n(${name}.vercel.app 은 이미 다른 사람이 쓰고 있어서 아래 주소로 정해졌습니다)`);
console.log(`\nDEPLOYED\n  사이트 주소: ${main}`);
