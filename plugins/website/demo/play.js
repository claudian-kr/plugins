#!/usr/bin/env node
/* Replays a scripted build of the LUMEN demo site, for previews and filming.
   usage: node play.js [siteDir=demo/site] [--speed 1]
   Run the studio first:  node studio/server.js demo/site   then open http://localhost:4321 */
const fs = require("fs"), path = require("path");
const HERE = __dirname, TPL = path.join(HERE, "..", "template"), SRC = path.join(HERE, "content");
const args = process.argv.slice(2);
let speed = 1; const si = args.indexOf("--speed"); if (si >= 0) { speed = +args[si + 1] || 1; args.splice(si, 2); }
const SITE = path.resolve(args[0] || path.join(HERE, "site"));
const LOG = path.join(SITE, ".studio", "events.jsonl");

const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const write = rel => copy(path.join(SRC, rel), path.join(SITE, rel));
const say = (agent, target, state, note = "") => fs.appendFileSync(LOG, JSON.stringify({ agent, target, state, note, t: Date.now() }) + "\n");

function reset() {
  fs.mkdirSync(path.join(SITE, ".studio"), { recursive: true });
  for (const d of ["sections", "objects"]) { fs.rmSync(path.join(SITE, d), { recursive: true, force: true }); fs.mkdirSync(path.join(SITE, d)); }
  for (const f of ["index.html", "runtime.js", "base.css", "theme.css"]) copy(path.join(TPL, f), path.join(SITE, f));
  fs.writeFileSync(path.join(SITE, "site.json"), JSON.stringify({ title: "새 사이트", sections: [] }));
  if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, "");
}

/* [ms, action] — agents say what they start, write the file, then report done.
   The studio turns each file into cursor work (drag, type, paint, print), so timing here only sets the order. */
const T = [
  [0, () => write("site.json")],
  [150, () => { say("기획", "nav", "start", "메뉴 구성"); say("디자인", "theme", "start", "색·서체 정하는 중"); say("카피", "story", "start", "브랜드 문장");
               say("개발", "collection", "start", "제품 카드"); say("3D", "3d:bottle", "start", "향수병 모델링"); }],
  [500, () => { write("theme.css"); say("디자인", "theme", "done"); }],
  [800, () => say("디자인", "hero", "start", "첫 화면")],
  [1200, () => { write("sections/nav.html"); write("sections/hero.html"); write("sections/story.html"); write("sections/collection.html"); write("objects/bottle.js"); }],
  [1700, () => { say("기획", "nav", "done"); say("디자인", "hero", "done"); say("카피", "story", "done"); say("개발", "collection", "done"); say("3D", "3d:bottle", "done", "향수병 완성"); }],
  [2000, () => { say("기획", "footer", "start", "푸터"); say("디자인", "marquee", "start", "향료 띠"); say("카피", "notes", "start", "향의 구조");
                say("개발", "atelier", "start", "아틀리에 섹션"); say("3D", "3d:rings", "start", "금색 링 모델링"); }],
  [2500, () => { write("sections/footer.html"); write("sections/marquee.html"); write("sections/notes.html"); write("sections/atelier.html"); write("objects/rings.js"); }],
  [3000, () => { say("기획", "footer", "done"); say("디자인", "marquee", "done"); say("카피", "notes", "done"); say("개발", "atelier", "done"); say("3D", "3d:rings", "done", "링 완성"); }],
  [3300, () => say("카피", "cta", "start", "방문 안내")],
  [3800, () => write("sections/cta.html")],
  [4300, () => say("카피", "cta", "done")],
];

reset();
console.log(`reset ${SITE} — starting in 2s (speed ${speed})`);
setTimeout(() => {
  for (const [ms, fn] of T) setTimeout(fn, ms / speed);
  setTimeout(() => console.log("done"), (T[T.length - 1][0] + 500) / speed);
}, 2000);
