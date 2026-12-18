import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "dist-single");

execSync("npx tsc -b && npx vite build", {
  stdio: "inherit",
  env: { ...process.env, SINGLE_FILE: "1" },
});

const jsPath = path.join(outDir, "bundle.js");
const cssPath = path.join(outDir, "bundle.css");

const js = fs.readFileSync(jsPath, "utf8").replace(/<\/script>/gi, "<\\/script>");
const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, "utf8").replace(/<\/style>/gi, "<\\/style>") : "";

const favicon =
  "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2714%27 fill=%27%23040a1c%27/%3E%3Cpolygon points=%2732,8 38.5,24 56,25 42.5,36 46.8,53 32,43.5 17.2,53 21.5,36 8,25 25.5,24%27 fill=%27%23ffedaa%27/%3E%3C/svg%3E";

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="${favicon}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Aurora Dream Christmas Tree</title>
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`;

const target = path.join(outDir, "aurora-dream-christmas-tree.html");
fs.writeFileSync(target, html, "utf8");
fs.rmSync(jsPath, { force: true });
fs.rmSync(cssPath, { force: true });
fs.rmSync(path.join(outDir, "index.html"), { force: true });
fs.rmSync(path.join(outDir, "vite.svg"), { force: true });

const kb = (fs.statSync(target).size / 1024).toFixed(1);
console.log(`Built standalone single-file HTML: ${target} (${kb} KB)`);
