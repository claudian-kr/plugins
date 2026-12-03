#!/usr/bin/env node
/* Report agent activity to the studio.
   usage: node say.js <agent> <target> <start|done> [note] [--site <dir>]
   <target>  a section id (e.g. hero, about) or 3d:<objectName>
   Example: node say.js "3D" 3d:crystal start "크리스털 빚는 중" */
const fs = require("fs"), path = require("path");
const args = process.argv.slice(2);
let site = "site"; const i = args.indexOf("--site");
if (i >= 0) { site = args[i + 1]; args.splice(i, 2); }
const [agent, target, state = "start", note = ""] = args;
if (!agent || !target) { console.error("usage: node say.js <agent> <target> <start|done> [note]"); process.exit(1); }
const log = path.join(path.resolve(site), ".studio", "events.jsonl");
fs.mkdirSync(path.dirname(log), { recursive: true });
fs.appendFileSync(log, JSON.stringify({ agent, target, state, note, t: Date.now() }) + "\n");
