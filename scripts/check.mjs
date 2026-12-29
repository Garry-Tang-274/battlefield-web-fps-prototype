import { checkArt } from "./check-art.mjs";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const root = path.resolve(import.meta.dirname, "..");
const build = /export const BUILD = "([^"]+)"/.exec(
  fs.readFileSync(path.join(root, "src/config.js"), "utf8"),
)?.[1];
if (!build) throw new Error("Missing release revision");
let failed = false;
const vendor = path.join(root, "vendor/three.min.js");
if (
  spawnSync(process.execPath, ["--check", vendor]).status !== 0 ||
  !fs.readFileSync(vendor, "utf8").includes("debug.deferLink")
) {
  failed = true;
  console.error("Check the r128 staging hooks in vendor/three.min.js");
}
const sources = fs.readdirSync(path.join(root, "src"));
const modules = ["src", "sortie"].flatMap((dir) =>
  fs
    .readdirSync(path.join(root, dir))
    .filter((n) => n.endsWith(".js"))
    .map((n) => path.join(dir, n)),
);
for (const file of modules) {
  const full = path.join(root, file),
    result = spawnSync(process.execPath, ["--check", full], {
      encoding: "utf8",
    });
  if (result.status !== 0) {
    failed = true;
    console.error(result.stderr);
  }
  const source = fs.readFileSync(full, "utf8");
  for (const match of source.matchAll(
    /(?:from\s+|\bimport\s*\(?\s*)['"](\.\.?\/[^'"]+)['"]/g,
  )) {
    if (
      !fs.existsSync(path.resolve(path.dirname(full), match[1].split("?")[0]))
    ) {
      failed = true;
      console.error("Missing import:", file, match[1]);
    }
    if (!match[1].endsWith(`?rev=${build}`)) {
      failed = true;
      console.error("Stale module revision:", file, match[1]);
    }
  }
  // Module workers inherit the current query via import.meta.url. Check
  // the target itself without pinning a second, independent revision.
  for (const [, ref] of source.matchAll(
    /new URL\(\s*["'](\.\.?\/[^'"]+\.js)["']\s*,\s*import\.meta\.url/g,
  )) {
    if (!fs.existsSync(path.resolve(path.dirname(full), ref))) {
      failed = true;
      console.error("Missing module URL:", file, ref);
    }
  }
}
const html = fs.readFileSync(path.join(root, "index.html"), "utf8"),
  ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const { version } = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const config = fs.readFileSync(path.join(root, "src/config.js"), "utf8");
if (
  !config.includes(`export const VERSION = "${version}"`) ||
  !html.includes(`v${version} / ${build}`)
) {
  failed = true;
  console.error("Mismatched client version or loading-screen revision");
}
if (new Set(ids).size !== ids.length) {
  failed = true;
  console.error("Duplicate HTML ids");
}
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  if (/^(https?:|data:|\.\/)/.test(match[1])) continue;
  if (
    (match[1].startsWith("src/") ||
      match[1].startsWith("vendor/three.min.js") ||
      match[1].startsWith("assets/models/") ||
      match[1].startsWith("assets/breakwater.")) &&
    !match[1].endsWith(`?rev=${build}`)
  ) {
    failed = true;
    console.error("Stale entry revision:", match[1]);
  }
  if (!fs.existsSync(path.join(root, match[1].split("?")[0]))) {
    failed = true;
    console.error("Missing page asset:", match[1]);
  }
}
// The stand-alone sortie guide reads BUILD and MAPS from the game.
// Don't let an old copy of the guide generate mixed-version launch links.
const guide = fs.readFileSync(path.join(root, "sortie/index.html"), "utf8");
// A local module may precede an external link to the repository. Check
// each script tag and its inline code, not the rest of the document.
for (const page of [html, guide]) {
  for (const [script] of page.matchAll(/<script\b[\s\S]*?<\/script\s*>/gi)) {
    if (/https?:\/\/|\bsrc\s*=\s*["']?(?:\/\/|data:)/i.test(script)) {
      failed = true;
      console.error("Runtime scripts must be local");
    }
  }
}
for (const ref of ["menu.js", "sortie.css"]) {
  if (
    !guide.includes(`"${ref}?rev=${build}"`) ||
    !fs.existsSync(path.join(root, "sortie", ref))
  ) {
    failed = true;
    console.error("Missing or stale sortie entry:", ref);
  }
}
for (const id of ["previous", "next", "guide-link", "copy", "manual", "launch", "shot"]) {
  if (guide.split(`id="${id}"`).length !== 2) {
    failed = true;
    console.error("Missing or duplicate sortie control:", id);
  }
}
for (const file of sources.filter((n) => n.endsWith(".css"))) {
  if (!html.includes(`href="src/${file}?rev=${build}"`)) {
    failed = true;
    console.error("Missing or stale stylesheet:", file);
  }
  const css = fs.readFileSync(path.join(root, "src", file), "utf8");
  for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (/^(data:|#|%23)/.test(url)) continue;
    if (
      !url.endsWith(`?rev=${build}`) ||
      !fs.existsSync(path.resolve(root, "src", url.split("?")[0]))
    ) {
      failed = true;
      console.error("Missing or stale CSS asset:", file, url);
    }
  }
}
checkArt(root);
if (failed) process.exitCode = 1;
else
  console.log(
    "Source syntax, module graph, release revisions, page assets and DOM ids: OK",
  );
