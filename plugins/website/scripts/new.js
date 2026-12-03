#!/usr/bin/env node
/* Create a new site folder from the template.
   usage: node new.js <dir> */
const fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2] || "my-site");
const TPL = path.join(__dirname, "..", "template");
if (fs.existsSync(path.join(dir, "site.json"))) { console.log("EXISTS " + dir); process.exit(0); }
fs.mkdirSync(path.join(dir, "sections"), { recursive: true });
fs.mkdirSync(path.join(dir, "objects"), { recursive: true });
fs.mkdirSync(path.join(dir, ".studio"), { recursive: true });
for (const f of ["index.html", "runtime.js", "base.css", "theme.css"]) fs.copyFileSync(path.join(TPL, f), path.join(dir, f));
fs.writeFileSync(path.join(dir, "site.json"), JSON.stringify({ title: "새 사이트", lang: "ko", sections: [] }, null, 2));
fs.writeFileSync(path.join(dir, ".gitignore"), ".studio/\n.deploy/\n.vercel/\n");
console.log("CREATED " + dir);
