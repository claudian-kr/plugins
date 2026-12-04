---
name: website
description: 웹사이트 제작팩. Use when the user asks to make, build, change, or deploy a website or landing page ("사이트 만들어줘", "홈페이지 만들어", "랜딩 페이지", "섹션 추가해줘", "3D 넣어줘", "색 바꿔줘", "배포해줘", "build me a website"). Several agents build the site in parallel while a live studio shows each agent as a cursor that drags boxes, types text, paints colors and prints 3D objects. Deploys to the user's own Vercel account.
argument-hint: "[만들고 싶은 사이트 설명 | 수정할 내용 | 배포]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/*), Bash(node "${CLAUDE_PLUGIN_ROOT}/studio/*), Bash(npx --yes vercel@latest *)
---

# 웹사이트 제작팩

Talk to the user in their language (Korean by default), short and plain. They are often not developers.

Plugin files live at `${CLAUDE_PLUGIN_ROOT}`. Read `${CLAUDE_PLUGIN_ROOT}/skills/website/reference.md` before writing any site file — it defines the section, style and 3D formats the studio needs.

Request: $ARGUMENTS

Decide which flow applies: **A. new site**, **B. change an existing site**, **C. deploy**.

## Studio on or off

The studio (the live screen where each agent is a moving cursor) is on by default. It is only a show: the finished site is the same either way, and the start/done reports cost a little extra usage. Turn it off when the user asks ("작업 화면 없이", "커서 끄고", "사용량 아끼게", "studio off"):
- set `"studio": false` in `site.json` (remembered for later changes to this site), skip step A3 (do not start the studio), and skip every `say.js` call — yours and the builders' (tell each builder `studio: off`).
- At the end, tell the user they can say "사이트 보여줘" to see it in the browser, or "배포해줘".
- "사이트 보여줘" / "미리 보여줘": start the studio server (step A3's command) and give the user its URL; with no agent working it just shows the finished site.
- "작업 화면 다시 사용해줘" / "작업 화면 켜줘" / "커서 다시 켜줘": set `"studio": true` (or remove the key) and follow the normal steps again.

## One page or several pages

A site is one page by default: every section stacks on `index.html`, and menu links scroll to a section (`href="#story"`). Use several pages only when the user asks for them ("페이지 나눠줘", "메뉴 누르면 다른 페이지로", "컬렉션 페이지 따로") or clearly needs them (a shop with many products, a blog). Then:
- add `"pages"` to `site.json`: `{ "collection": { "title": "컬렉션", "sections": ["nav", "collection-list", "footer"] } }`. The home page keeps `"sections"`. Page ids: lowercase letters, numbers, `-`. Sections such as `nav` and `footer` are shared by every page that lists them.
- links between pages are plain file links: `href="collection.html"`, back home `href="index.html"`, a section on another page `href="index.html#story"`. Inside a page, `#id` links still scroll.
- the studio switches to the page an agent is working on. Deploying makes one `<id>.html` per page, so the address is `…vercel.app/collection.html`.

## A. New site

1. **Understand the ask in one pass.** If the brand/purpose is unclear, ask at most one short question; otherwise decide yourself (name, tone, sections, colors, 3D objects). Never invent fake reviews, fake awards or real-looking personal data. Prices, addresses, hours and phone numbers only when the user gave them; otherwise leave that line out entirely (no "[주소 입력]" placeholders on the page) and tell the user at the end what they can add.
2. **Create the folder** inside the current working directory, named with a short English slug (e.g. `cafe-ondo`):
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/new.js" "<absolute dir>"`
3. **Open the studio before writing anything** (so the user watches the whole build). Skip this step when the studio is off (see above). Start it with the Bash tool in the background (`run_in_background: true`):
   `node "${CLAUDE_PLUGIN_ROOT}/studio/server.js" "<dir>" --open`
   Read its first output line (`STUDIO http://localhost:PORT`) and tell the user: "브라우저에 작업 화면이 열렸습니다. 커서들이 사이트를 만드는 모습을 보실 수 있습니다." with the URL.
4. **Plan** 6–9 sections (nav first, footer last) and 1–3 3D objects. Decide the layout from this brand, not from a default template: pick one layout idea for the whole site (e.g. a photo-like full-bleed first screen, an editorial column with big type, an asymmetric split, a horizontal scroll strip, a big numbered list) and give each section its own arrangement so no two neighbouring sections share the same pattern. Avoid the stock pattern "centered hero → three equal cards → centered text". If the user described a layout or gave a reference site, follow that instead. Write `site.json` (title, description, lang, sections, and `pages` only if the site has several pages). Empty sketch slots appear in the studio right away.
5. **Theme first (you, as "디자인").**
   `node "${CLAUDE_PLUGIN_ROOT}/studio/say.js" --site "<dir>" "디자인" theme start "색·서체 정하는 중"` → write `theme.css` (tokens + shared classes only) → `... "디자인" theme done`.
6. **Build in parallel.** In ONE message, launch several `website:builder` subagents with the Agent tool — one per group of 1–3 sections, plus one per 3D object. Give each:
   - its display name (Korean role, unique, short: 기획, 카피, 레이아웃, 개발, 3D, 3D-2 …)
   - the absolute site dir and `${CLAUDE_PLUGIN_ROOT}` path
   - exactly which files it owns (`sections/<id>.html` or `objects/<name>.js`) — no two agents own the same file, nobody but you edits `theme.css` or `site.json`
   - the brief: brand, tone, copy direction, the layout you chose for its sections, the theme tokens/classes you defined, and for 3D: the object description, color, and the `data-3d` name the section uses
   - for a multi-page site: which page each section is on and the exact link targets (`collection.html`, `index.html#story`)
   - `studio: off` when the studio is off
   Put a section that hosts a 3D object and that object's agent in the same batch.
7. When all builders return, check every section in `site.json` has its file and every `data-3d` name has `objects/<name>.js`. Fix gaps yourself (with say.js start/done around each write).
8. Tell the user it is done, in 3–4 lines: the studio URL, what was made (say whether it is one page or several pages, and how the menu behaves), and that they can ask for changes ("3D를 금색 링으로 바꿔줘", "가운데에 떠오르는 오브제 넣어줘") or say "배포해줘".

## B. Change an existing site

- Find the site folder (a dir with `site.json` + `.studio`). If the studio server is not running, start it again (step A3) — unless `site.json` has `"studio": false`; then make the change without the studio and without `say.js`.
- "페이지 나눠줘" on a one-page site: move sections into `pages` in `site.json`, add any new sections, and change the menu links to page links (see "One page or several pages").
- "작업 화면 다시 열어줘": run step A3's command again — if the studio is already running it just reopens the browser at the same URL.
- Small change → do it yourself. Several independent changes → parallel `website:builder` agents, one file each.
- Every edit is wrapped (studio on): `say.js ... <name> <target> start "<what>"` → edit → `say.js ... done`. Targets: section id, `theme`, or `3d:<name>`.
- New section: add it to `site.json` first, then write its file.
- Changing an object: rewrite `objects/<name>.js`; the studio prints it again.
- Motion on text, buttons, menus or numbers (Anime.js, Motion, count-up): add a `<script type="module">` to that section — see "Motion" in reference.md.
- Motions on a 3D element: `data-motion` = any of `float` (rises in and fades out while scrolling past), `spin` (spins in when it appears), `scroll` (turns with scrolling), `follow` (turns toward the mouse / phone tilt). Combine freely.

## C. Deploy

1. If `<dir>/.studio/deployed.json` exists, the site was deployed before: reuse its `project` name and do not ask again. Otherwise ask for the address name once, suggesting the folder slug: "주소를 무엇으로 할까요? 예: cafe-ondo → cafe-ondo.vercel.app". Lowercase letters, numbers, `-` only.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/deploy.js" "<dir>" <name>`.
3. Exit code 2 (`NOT_LOGGED_IN`): run `npx --yes vercel@latest login` in the background, read its output, and give the user the link/code it prints: "브라우저에서 Vercel 로그인 후 승인 버튼을 눌러 주세요. 계정이 없으면 같은 화면에서 무료로 가입할 수 있습니다." Never type passwords or codes for them. When login finishes, run deploy again.
4. On success give the user the address the script printed (`사이트 주소: …`). Visitors see only the finished site — the cursors are just for the person building it. If the name was taken, Vercel gives another address — show the one the script printed and say why.
5. Own domain: explain they add it in Vercel → Project → Settings → Domains, then set the DNS record Vercel shows at their domain registrar. Do not change DNS for them.
