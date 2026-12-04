/* Site runtime
   - assembles the page from site.json + sections/<id>.html
   - mounts 3D objects: <div data-3d="name" data-motion="float spin scroll follow" data-color="#hex"></div>
     each object lives in objects/<name>.js and exports default ({THREE, color}) => ({ object, update?(t) })
   - build mode (?build, used inside the studio): new content arrives as a sketch and waits for
     agent cursors to drag out boxes, type text, paint colors and print 3D objects. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const app = document.getElementById("app");
const QS = new URLSearchParams(location.search);
const BUILD = QS.has("build");
const src = p => p;
const bust = () => "?t=" + Date.now();
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const emit = (type, d) => window.__siteHook ? window.__siteHook(type, d) : (window.__siteQ ||= []).push([type, d]);
if (BUILD) document.documentElement.classList.add("building");
let cfg = { sections: [] };
/* pages: index.html shows site.json "sections"; <id>.html shows site.json "pages"[id].sections */
const PAGE = (() => { const m = location.pathname.match(/\/([^/]+?)\.html$/); return m && m[1] !== "index" ? decodeURIComponent(m[1]) : null; })();
const pageOf = () => (PAGE && cfg.pages && cfg.pages[PAGE]) || null;
const wanted = () => (pageOf() || cfg).sections || [];

/* ---------- sections ---------- */
const slot = id => app.querySelector(`[data-sec="${CSS.escape(id)}"]`);
const skeleton = id => `<div class="sk sk-${id === "nav" ? "nav" : "block"}"><i></i><i></i><i></i></div>`;

async function loadConfig() {
  try { cfg = await (await fetch(src("site.json") + bust())).json(); } catch { cfg = { sections: [] }; }
  const pg = pageOf();
  document.title = pg && pg.title ? `${pg.title} — ${cfg.title || ""}` : cfg.title || "새 사이트";
  if (cfg.lang) document.documentElement.lang = cfg.lang;
  const want = wanted();
  [...app.children].forEach(el => { if (!want.includes(el.dataset.sec)) el.remove(); });
  want.forEach((id, i) => {
    let el = slot(id);
    if (!el) { el = document.createElement(id === "nav" ? "header" : id === "footer" ? "footer" : "section"); el.dataset.sec = id; el.className = "slot empty"; el.innerHTML = skeleton(id); }
    if (app.children[i] !== el) app.insertBefore(el, app.children[i] || null);
  });
}

async function loadSection(id, animate = true) {
  const el = slot(id); if (!el) return;
  let html;
  try { const r = await fetch(src(`sections/${id}.html`) + bust()); if (!r.ok) return; html = await r.text(); } catch { return; }
  unmount3D(el);
  el.innerHTML = html;
  el.classList.remove("empty");
  if (BUILD && animate) prepare(el);
  else if (!BUILD) { el.classList.add("fresh"); setTimeout(() => el.classList.remove("fresh"), 1200); }
  else el.__painted = true;
  mount3D(el, animate); observeReveal(el);
  if (BUILD && animate) whenBuilt(el, () => runScripts(el)); else runScripts(el);
}

/* <script> tags in a section (motion libraries etc.) do not run when inserted with innerHTML, so run them again.
   While the cursors are still building the section, wait until every block is made. */
function runScripts(el) {
  el.querySelectorAll("script").forEach(old => {
    const s = document.createElement("script");
    for (const a of old.attributes) s.setAttribute(a.name, a.value);
    s.textContent = old.textContent;
    old.replaceWith(s);
  });
}
function whenBuilt(el, fn) {
  const ready = () => !el.isConnected || (!el.classList.contains("raw") && !el.querySelector(".bq"));
  if (ready()) return fn();
  const mo = new MutationObserver(() => { if (ready()) { mo.disconnect(); if (el.isConnected) fn(); } });
  mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["class"] });
}

/* only sections that are not on the page yet get loaded */
async function reloadAll(animate = true) { await loadConfig(); await Promise.all(wanted().map(id => slot(id).classList.contains("empty") ? loadSection(id, animate) : null)); }
function reloadCss(name) {
  document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
    const orig = l.dataset.src || (l.dataset.src = (l.getAttribute("href") || "").split("?")[0]);
    if (!orig || orig.startsWith("http")) return;
    if (!name || orig.endsWith(name)) l.href = src(orig) + bust();
  });
}

/* reveal-on-scroll for elements with .rv */
const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
const observeReveal = root => root.querySelectorAll(".rv").forEach(el => BUILD ? el.classList.add("in") : rio.observe(el));

/* ---------- build mode: mark what the cursors must make ---------- */
const BOX = "[data-box],article,figure,img,svg,.card,.chip,.sw,.stat,hr";
const ownText = n => [...n.childNodes].some(t => t.nodeType === 3 && t.data.trim());
function prepare(el) {
  const prev = el.__texts || null, blocks = [];
  (function walk(n) {
    for (const c of n.children) {
      if (/^(CANVAS|SCRIPT|STYLE|BR)$/.test(c.tagName)) continue;
      const kind = c.matches("[data-3d]") ? "3d" : ownText(c) ? "text" : (c.matches(BOX) || !c.children.length) ? "box" : null;
      if (kind) { c.dataset.b = kind; blocks.push(c); }
      if (kind !== "text" && kind !== "3d") walk(c);
    }
  })(el);
  const texts = blocks.map(b => b.dataset.b === "text" ? b.textContent : "#");
  const queued = prev ? blocks.filter((b, i) => b.dataset.b === "text" && texts[i] !== prev[i]) : blocks;
  queued.forEach(b => b.classList.add("bq"));
  el.__texts = texts;
  if (!el.__painted) el.classList.add("raw");
  if (queued.length || !el.__painted) emit("section", { el, id: el.dataset.sec, blocks: queued, paint: !el.__painted });
}

/* ---------- 3D ---------- */
const objs = new Set(), built = new Set();
const mats = m => Array.isArray(m.material) ? m.material : [m.material];
const vio = new IntersectionObserver(es => es.forEach(e => { const o = e.target.__o; if (o) { o.vis = e.isIntersecting; if (o.vis && !o.revealAt) o.revealAt = performance.now(); } }), { rootMargin: "120px" });
let px = 0, py = 0;
addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; }, { passive: true });
addEventListener("deviceorientation", e => { if (e.gamma == null) return; px = Math.max(-.5, Math.min(.5, e.gamma / 60)); py = Math.max(-.5, Math.min(.5, (e.beta - 45) / 60)); }, { passive: true });

function unmount3D(root) { root.querySelectorAll("[data-3d]").forEach(el => { const o = el.__o; if (o) o.dispose(); }); }
function mount3D(root, animate) { root.querySelectorAll("[data-3d]").forEach(el => { if (!el.__o) createObj(el, animate); }); }

async function createObj(el, animate) {
  const name = el.dataset["3d"];
  const canvas = document.createElement("canvas"); canvas.className = "obj3d"; el.appendChild(canvas);
  const rd = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  rd.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6)); rd.outputColorSpace = THREE.SRGBColorSpace;
  rd.toneMapping = THREE.ACESFilmicToneMapping; rd.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(rd); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 100); cam.position.set(0, 0, 6.2);
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 4, 5); scene.add(key, new THREE.AmbientLight(0xffffff, .35));
  const holder = new THREE.Group(); scene.add(holder);
  const o = { el, name, rd, scene, cam, holder, vis: false, revealAt: 0, made: null, parts: null, animate, motions: (el.dataset.motion || "").split(/\s+/).filter(Boolean), born: 0 };
  o.dispose = () => { objs.delete(o); vio.unobserve(el); rd.dispose(); canvas.remove(); el.__o = null; };
  el.__o = o; objs.add(o); vio.observe(el);
  await loadModel(o);
}

async function loadModel(o) {
  try {
    const mod = await import(new URL(src(`objects/${o.name}.js`) + bust(), location.href).href);
    const made = mod.default({ THREE, color: o.el.dataset.color || getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#C15F3C" });
    o.holder.clear(); o.made = made; o.build = null; o.pendingBuild = null; o.parts = null;
    const obj = made.object || made; o.holder.add(obj);
    const box = new THREE.Box3().setFromObject(obj), s = new THREE.Vector3(); box.getSize(s);
    const c = new THREE.Vector3(); box.getCenter(c); obj.position.sub(c);
    o.holder.scale.setScalar(2.4 / Math.max(s.x, s.y, s.z, .001)); o.holder.userData.s0 = o.holder.scale.x;
    if (BUILD) {
      if (o.animate && !built.has(o.name)) {
        const meshes = []; o.holder.traverse(m => { if (m.isMesh) meshes.push(m); });
        meshes.forEach(m => { m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone(); mats(m).forEach(x => x.visible = false); });
        o.pendingBuild = meshes;
        emit("object", { el: o.el, name: o.name });
      } else built.add(o.name);
    } else {
      const R = s.length() / 2 * o.holder.scale.x;
      o.parts = buildReveal(obj, -R, R);
      o.revealAt = o.vis ? performance.now() : 0; o.born = 0;
    }
  } catch (e) { console.warn("3D object failed:", o.name, e); }
}

/* studio: print the object part by part, layer by layer, while the cursor sweeps the layer */
function build3D(el, color = "#7a5cff", speed = 1) {
  const o = el.__o; if (!o || !o.pendingBuild) return Promise.resolve();
  return new Promise(res => {
    const parts = o.pendingBuild.map(m => {
      const wirePlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1e9), solidPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1e9);
      const wire = new THREE.LineSegments(new THREE.WireframeGeometry(m.geometry), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9, clippingPlanes: [wirePlane], depthWrite: false }));
      wire.renderOrder = 10; m.add(wire);
      mats(m).forEach(x => { x.clippingPlanes = [solidPlane]; x.needsUpdate = true; });
      return { m, wire, wirePlane, solidPlane };
    });
    o.pendingBuild = null;
    speed *= Math.max(1, parts.length * 1.55 / 7);   // many parts: print faster so the whole object takes about 7s
    o.build = { parts, i: 0, phase: "wire", t0: performance.now(), speed, res };
  });
}
const _v = new THREE.Vector3(), _b = new THREE.Box3();
function tipTo(o, v) {
  v.project(o.cam); const r = o.rd.domElement.getBoundingClientRect();
  o.el.__tip = { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}
function stepBuild(o, now) {
  const b = o.build, p = b.parts[b.i]; if (!p) return;
  const dur = b.phase === "wire" ? .95 : .6, t = (now - b.t0) / 1000 * b.speed, k = Math.min(1, t / dur);
  o.holder.updateMatrixWorld(true);
  p.wire.visible = false; _b.setFromObject(p.m); p.wire.visible = true;
  const y = _b.min.y + (_b.max.y - _b.min.y) * k;
  if (b.phase === "wire") p.wirePlane.constant = y;
  else { p.solidPlane.constant = y; p.wire.material.opacity = .9 * (1 - k); }
  const sweep = .5 + .5 * Math.sin(t * 15);
  _v.set(_b.min.x + (_b.max.x - _b.min.x) * sweep, y, (_b.min.z + _b.max.z) / 2); tipTo(o, _v);
  if (k < 1) return;
  if (b.phase === "wire") { b.phase = "solid"; b.t0 = now; mats(p.m).forEach(x => x.visible = true); return; }
  p.m.remove(p.wire); p.wire.geometry.dispose();
  mats(p.m).forEach(x => { x.clippingPlanes = null; x.needsUpdate = true; });
  b.i++; b.phase = "wire"; b.t0 = now;
  if (b.i >= b.parts.length) { o.build = null; built.add(o.name); o.el.__tip = null; b.res(); }
}

/* live site: points → wireframe → solid scan */
function buildReveal(obj, lo, hi) {
  const meshes = []; obj.traverse(m => { if (m.isMesh) meshes.push(m); });
  const solidPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), lo);
  const wirePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -lo);
  const wireMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, clippingPlanes: [wirePlane], depthWrite: false });
  const ptsMat = new THREE.PointsMaterial({ color: 0xffffff, size: .035, transparent: true, opacity: 0, depthWrite: false });
  const extra = [];
  const tris = meshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  const dens = Math.max(.12, Math.min(1, 2500 / tris));
  meshes.forEach(m => {
    mats(m).forEach(mt => { mt.clippingPlanes = [solidPlane]; mt.needsUpdate = true; });
    const w = new THREE.LineSegments(new THREE.WireframeGeometry(m.geometry), wireMat); m.add(w); extra.push(w);
    const p = new THREE.Points(m.geometry, ptsMat); m.add(p); extra.push(p);
  });
  return { solidPlane, wirePlane, wireMat, ptsMat, lo, hi, extra, dens, done: false };
}
const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
function stepReveal(o, now) {
  const r = o.parts; if (!r || r.done) return;
  if (!o.revealAt) { r.solidPlane.constant = r.lo - 9; return; }
  const t = (now - o.revealAt) / 1000 * (still ? 6 : 1);
  r.ptsMat.opacity = ease(t / .5) * (1 - ease((t - 1.3) / .6)) * Math.min(1, r.dens * 2);
  r.wireMat.opacity = ease((t - .35) / .6) * .9 * r.dens * (1 - ease((t - 2.4) / .5));
  const k = ease((t - 1.1) / 1.4), y = r.lo + (r.hi - r.lo) * k + o.holder.position.y;
  r.solidPlane.constant = y; r.wirePlane.constant = -y;
  if (t > 3.1) { r.done = true; r.extra.forEach(x => x.parent && x.parent.remove(x)); o.holder.traverse(m => { if (m.isMesh) mats(m).forEach(mt => { mt.clippingPlanes = null; mt.needsUpdate = true; }); }); }
}

function motion(o, now) {
  const t = now / 1000, r = o.el.getBoundingClientRect(), vh = innerHeight;
  const into = Math.max(0, Math.min(1, (vh - r.top) / (vh * .55)));
  const leave = Math.max(0, Math.min(1, r.bottom / (vh * .45)));
  const prog = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
  const h = o.holder, m = o.motions;
  let y = 0, rx = .15, ry = t * .25, sc = 1, op = 1;
  if (m.includes("float")) { y = (1 - ease(into)) * -1.6 + Math.sin(t * 1.2) * .06; op = BUILD ? 1 : Math.min(ease(into), leave); }
  if (m.includes("spin")) { if (into > .25 && !o.born) o.born = now; const b = o.born ? ease((now - o.born) / 1400) : 0; sc = .25 + .75 * b; ry += (1 - b) * Math.PI * 2.2; if (!BUILD) op = Math.min(op, b * 1.4); }
  if (m.includes("scroll")) { ry = prog * Math.PI * 2.4; rx = .15 + (prog - .5) * .8; y += (prog - .5) * -.6; }
  if (m.includes("follow")) { ry += px * .9; rx += py * .6; }
  if (o.build) { ry = t * .35; sc = 1; }
  h.position.y += (y - h.position.y) * .12;
  h.rotation.x += (rx - h.rotation.x) * .08; h.rotation.y = m.includes("scroll") && !o.build ? h.rotation.y + (ry - h.rotation.y) * .1 : ry;
  const s = h.userData.s0 || (h.userData.s0 = h.scale.x); h.scale.setScalar(s * sc);
  o.rd.domElement.style.opacity = op.toFixed(3);
}

function frame(now) {
  for (const o of objs) {
    if (!o.vis) continue;
    const cw = o.rd.domElement.clientWidth, ch = o.rd.domElement.clientHeight;
    if (cw && ch && (o.w !== cw || o.h !== ch)) { o.w = cw; o.h = ch; o.rd.setSize(cw, ch, false); o.cam.aspect = cw / ch; o.cam.updateProjectionMatrix(); }
    motion(o, now);
    if (o.made && o.made.update) o.made.update(now / 1000);
    if (o.build) stepBuild(o, now); else stepReveal(o, now);
    o.rd.render(o.scene, o.cam);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

async function reloadObject(name) { built.delete(name); for (const o of objs) if (o.name === name) { o.animate = true; await loadModel(o); } }

window.__site = { BUILD, PAGE, reloadAll, loadConfig, loadSection, reloadCss, reloadObject, build3D };
if (app.hasAttribute("data-baked") && !BUILD) { [...app.children].forEach(el => { mount3D(el, false); observeReveal(el); }); }
else { if (app.hasAttribute("data-baked")) app.innerHTML = ""; reloadAll(false); }
