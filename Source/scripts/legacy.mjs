// Next.js ships a few runtime chunks with class static blocks, which Safari
// only parses from 16.4. Lower them so older iPhones can still hydrate the page.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { transform } from "esbuild";

const root = new URL("../out/_next/static/", import.meta.url).pathname;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (path.endsWith(".js")) yield path;
  }
}

let changed = 0;
for await (const file of walk(root)) {
  const code = await readFile(file, "utf8");
  if (!/static\s*\{/.test(code)) continue;
  const result = await transform(code, { target: "safari14", minifyWhitespace: true, legalComments: "inline" });
  await writeFile(file, result.code);
  changed++;
}
console.log(`Lowered syntax in ${changed} file(s)`);
