import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const distDir = path.resolve(process.cwd(), "dist/assets");
if (!fs.existsSync(distDir)) {
  console.error(`Missing ${distDir}. Run npm run build first.`);
  process.exit(1);
}

let jsRaw = 0;
let jsGzip = 0;
let cssRaw = 0;
let cssGzip = 0;
let fontRaw = 0;

for (const name of fs.readdirSync(distDir).sort()) {
  const full = path.join(distDir, name);
  const buf = fs.readFileSync(full);
  const gz = zlib.gzipSync(buf).length;
  if (name.endsWith(".js")) {
    jsRaw += buf.length;
    jsGzip += gz;
    console.log(`JS   ${name.padEnd(36)} ${(buf.length / 1024).toFixed(2).padStart(8)} kB | gzip ${(gz / 1024).toFixed(2).padStart(7)} kB`);
  } else if (name.endsWith(".css")) {
    cssRaw += buf.length;
    cssGzip += gz;
    console.log(`CSS  ${name.padEnd(36)} ${(buf.length / 1024).toFixed(2).padStart(8)} kB | gzip ${(gz / 1024).toFixed(2).padStart(7)} kB`);
  } else if (name.endsWith(".woff2") || name.endsWith(".woff")) {
    fontRaw += buf.length;
  }
}

console.log("----------------------------------------------------------------------");
console.log(`TOTAL JS   raw ${(jsRaw / 1024).toFixed(2)} kB | gzip ${(jsGzip / 1024).toFixed(2)} kB`);
console.log(`TOTAL CSS  raw ${(cssRaw / 1024).toFixed(2)} kB | gzip ${(cssGzip / 1024).toFixed(2)} kB`);
if (fontRaw > 0) {
  console.log(`TOTAL FONT raw ${(fontRaw / 1024).toFixed(2)} kB (self-hosted woff/woff2)`);
}
