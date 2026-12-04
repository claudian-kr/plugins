# Site format (read before writing files)

A site folder:
```
site.json          { "title", "description", "lang", "sections": ["nav", "hero", …, "footer"],
                     "pages": { "<id>": { "title", "sections": [...] } }   ← only for multi-page sites
                     "studio": false                                      ← only when the studio is off }
theme.css          design tokens + shared classes (owned by the lead)
sections/<id>.html one file per section — an HTML fragment, no <html>/<body>
objects/<name>.js  one 3D object per file
index.html, runtime.js, base.css   template — never edit
```

## Report every piece of work to the studio

```
node "<PLUGIN>/studio/say.js" --site "<dir>" "<your name>" <target> start "<짧은 설명, 12자 이내>"
… write the file …
node "<PLUGIN>/studio/say.js" --site "<dir>" "<your name>" <target> done
```
Skip both say.js lines when your brief says `studio: off`.
`<target>` = section id, `theme`, or `3d:<name>`. Always `start` before writing — the studio gives the file to the agent that claimed it, and that cursor then drags, types and paints it on screen. Write each file in one go (one Write), not in many small edits.

## theme.css

Set the tokens from base.css, plus shared classes:
```css
:root{--bg:#0E0D0B;--paper:#17150F;--ink:#F3EEE4;--mute:#9C9385;--line:#2C2820;--accent:#C9A46A;--accent-2:#E9D3A6;
 --font:"Pretendard",system-ui,sans-serif;--display:"MaruBuri",Georgia,serif;--radius:4px;--wrap:1180px}
body{background:var(--bg)}
```
Available from base.css: `.wrap` (centered container), `.band` (section padding), `.display` (display font), `.eyebrow` (small caps label), `.mute`, `.grid`, `.btn` / `.btn.solid` (adds →). Pretendard and MaruBuri (Korean serif) are loaded. Keep body copy readable (≥15px) and make it work on phones (≤820px).

## sections/<id>.html

- Start with a `<style>` block for this section's own CSS (scope selectors under a section class, e.g. `.hero …`). Never edit theme.css from a section.
- Then the markup, usually `<div class="wrap band <id>"> … </div>`. `nav` and `footer` use `.wrap` without `.band`.
- Put text directly inside elements (`<h2>`, `<p>`, `<a class="btn">`, `<li>`, `<span>`). Each element with its own text is typed by the cursor.
- Layout: follow the arrangement the brief gives this section. Vary widths, alignment and scale (one large item next to two small, text pinned to one side, offset or overlapping blocks, full-bleed bands). Do not default to a row of equal cards; use equal cards only when the items are truly equal (e.g. a price list) and the brief allows it.
- Cards, panels, swatches: use `<article>`, `.card`, `.chip`, `.stat`, or add `data-box` — the cursor drags these out as boxes before typing inside.
- No external images. Use type, CSS gradients/shapes, and 3D objects for visuals.
- Links: one-page site → `href="#<section id>"`. Multi-page site → `href="<page id>.html"`, home `href="index.html"`, a section on another page `href="index.html#<id>"`. Every button and menu item must go somewhere real; if there is no destination yet, leave the button out.
- 3D slot: `<div class="hero-obj" data-3d="bottle" data-motion="float follow" data-color="#D9A55B"></div>`, and give it a height in the section style (e.g. `height:min(70vh,600px)`). Put the 3D element first in the markup and place it with CSS grid if it should appear on the right — then the 3D agent can start early.
- Motion (when the user asks for it, e.g. "Anime.js로 로고가 모이면서 나타나게", "Motion으로 버튼 누르는 느낌", "숫자가 0부터 올라가게"): put one `<script type="module">` at the end of that section. Import from jsDelivr with a pinned version — Anime.js `https://cdn.jsdelivr.net/npm/animejs@5.0.0/+esm`, Motion `https://cdn.jsdelivr.net/npm/motion@14.14.0/+esm`. Select elements under the section only: `document.querySelector('[data-sec="<id>"] …')` (`document.currentScript` is null in modules). The runtime runs the script after the cursors finish the section, on the preview, and on the deployed site. Respect `prefers-reduced-motion` (show the end state). Bklit UI needs React — this site is not React, so build charts and count-ups in plain JS instead.
- Copy: short, concrete, brand voice. No fake reviews, awards, statistics or personal data. No placeholder text like "[주소를 입력해 주세요]" — if a fact is unknown, leave that element out.

## objects/<name>.js

```js
// "<one-line description of the object>"
export default ({ THREE, color }) => {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: .25, envMapIntensity: 2 });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(1, .08, 24, 120), gold));
  return { object: g, update: t => { g.rotation.z = t * .3; } };   // update is optional
};
```
- Only `THREE` core (it is passed in; do not import). No textures or external files.
- Build from several meshes (each mesh is printed one after another, bottom to top) — 3–8 parts looks best.
- MeshStandardMaterial / MeshPhysicalMaterial (metal, glass with `transparent:true, opacity`, clearcoat). An environment map and lights are provided. The object is auto-centered and scaled.
- Keep geometry moderate (segments ≤ 160).
