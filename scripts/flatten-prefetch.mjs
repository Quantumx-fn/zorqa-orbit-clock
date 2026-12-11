/**
 * Next 16 static export writes route prefetch files into nested folders
 * (method/__next.X/method/__PAGE__.txt), but the client asks for flat names
 * (method/__next.X.method.__PAGE__.txt). Static hosts then answer 404 and every
 * link click falls back to a full page load. This copies each nested file to the
 * flat name next to it. Safe to run more than once.
 */
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(process.argv[2] || "out");
let copied = 0;

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesUnder(p) : [p];
  });
}

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (e.name.startsWith("__next.")) {
      for (const f of filesUnder(p)) {
        const flat = path.relative(dir, f).split(path.sep).join(".");
        const target = path.join(dir, flat);
        if (!fs.existsSync(target)) {
          fs.copyFileSync(f, target);
          copied++;
        }
      }
    } else if (e.name !== "_next") {
      walk(p);
    }
  }
}

walk(OUT);
console.log(`flatten-prefetch: ${copied} files`);
